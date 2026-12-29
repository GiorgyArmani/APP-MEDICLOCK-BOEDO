"use server"

import { getCurrentDoctor } from "@/lib/actions/auth"
import { sendPush } from "@/lib/notifications/push"
import { getSupabaseAdminClient } from "@/lib/supabase/server"

// The server sends requests to this address, so only real push services are accepted
const PUSH_HOSTS = /^(fcm\.googleapis\.com|([a-z0-9-]+\.)*(push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com))$/

/** Links this device to the logged-in doctor. With `confirm`, sends a first notification to prove it works. */
export async function savePushSubscription(
    input: { endpoint?: string; keys?: Record<string, string> },
    confirm: boolean,
) {
    const doctor = await getCurrentDoctor()
    if (!doctor) return { error: "No autenticado" }

    const url = URL.canParse(input.endpoint ?? "") ? new URL(input.endpoint!) : null
    if (!url || url.protocol !== "https:" || url.port || !PUSH_HOSTS.test(url.hostname) || !input.keys?.p256dh || !input.keys?.auth) {
        return { error: "Suscripción inválida" }
    }

    const subscription = { endpoint: url.href, doctor_id: doctor.id, p256dh: input.keys.p256dh, auth: input.keys.auth }
    const supabase = await getSupabaseAdminClient()
    const { error } = await supabase.from("push_subscriptions").upsert(subscription)
    if (error) {
        console.error("Error saving push subscription:", error)
        return { error: error.message }
    }

    if (confirm) {
        const sent = await sendPush(subscription, {
            title: "Recordatorios activados",
            body: "Te avisaremos para marcar la entrada y la salida de tus guardias.",
            url: "/dashboard",
            tag: "reminders-on",
        })
        if (!sent) return { error: "No se pudo enviar la notificación de prueba" }
    }
    return { success: true }
}
