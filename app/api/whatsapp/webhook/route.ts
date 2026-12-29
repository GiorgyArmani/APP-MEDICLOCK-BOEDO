import { createHmac, timingSafeEqual } from "node:crypto"
import { NextResponse } from "next/server"
import { insertChatMessage } from "@/lib/notifications/chat-message"
import { sendWhatsAppText } from "@/lib/notifications/whatsapp"
import { getSupabaseAdminClient } from "@/lib/supabase/server"
import { toWhatsAppNumber } from "@/lib/utils/phone"

export const dynamic = "force-dynamic"

interface IncomingMessage {
    id: string
    from: string
    type: string
    text?: { body: string }
}

interface WebhookPayload {
    entry?: {
        changes?: {
            value?: {
                messages?: IncomingMessage[]
                statuses?: { id: string; status: string; errors?: unknown }[]
            }
        }[]
    }[]
}

/** Meta calls this once, when the webhook URL is registered. */
export async function GET(request: Request) {
    const params = new URL(request.url).searchParams
    const token = process.env.WHATSAPP_VERIFY_TOKEN
    if (!token || params.get("hub.mode") !== "subscribe" || params.get("hub.verify_token") !== token) {
        return new Response("Forbidden", { status: 403 })
    }
    return new Response(params.get("hub.challenge"))
}

function hasValidSignature(body: string, signature: string | null) {
    const secret = process.env.WHATSAPP_APP_SECRET
    if (!secret || !signature) return false
    const expected = Buffer.from(`sha256=${createHmac("sha256", secret).update(body).digest("hex")}`)
    const received = Buffer.from(signature)
    return expected.length === received.length && timingSafeEqual(expected, received)
}

/** Puts what doctors write to the bot in their internal chat with the administration. */
export async function POST(request: Request) {
    const body = await request.text()
    if (!hasValidSignature(body, request.headers.get("x-hub-signature-256"))) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const payload = JSON.parse(body) as WebhookPayload
    const values = (payload.entry ?? []).flatMap((e) => e.changes ?? []).map((c) => c.value)

    for (const status of values.flatMap((v) => v?.statuses ?? [])) {
        if (status.status === "failed") console.error("[WhatsApp] Not delivered:", status.id, JSON.stringify(status.errors))
    }

    const messages = values.flatMap((v) => v?.messages ?? []).filter((m) => m.type !== "reaction")
    if (messages.length === 0) return NextResponse.json({ ok: true })

    const supabase = await getSupabaseAdminClient()
    const { data: doctors, error } = await supabase
        .from("doctors")
        .select("id, role, full_name, phone_number")
        .not("phone_number", "is", null)
    // Any 5xx makes Meta deliver the messages again
    if (error) {
        console.error("[WhatsApp] Error fetching doctors:", error)
        return NextResponse.json({ error: "Internal server error" }, { status: 500 })
    }

    for (const message of messages) {
        const from = `+${message.from}`
        const doctor = doctors.find((d) => toWhatsAppNumber(d.phone_number) === toWhatsAppNumber(from))
        if (!doctor) {
            await sendWhatsAppText(from, "No encontramos este número en MediClock. Pedile a la administración que actualice tu teléfono.")
            continue
        }

        const text = message.text?.body
        const { error: insertError } = await insertChatMessage(
            doctor.id,
            doctor,
            text ?? "[Envió por WhatsApp un audio, imagen o archivo que no se puede ver aquí]",
            message.id,
        )
        // 23505: Meta delivered the same message twice
        if (insertError?.code === "23505") continue
        if (insertError) {
            console.error("[WhatsApp] Error saving message:", insertError)
            return NextResponse.json({ error: "Internal server error" }, { status: 500 })
        }
        if (!text) await sendWhatsAppText(from, "Por ahora solo podemos leer mensajes de texto. ¿Nos lo escribís?")
    }

    return NextResponse.json({ ok: true })
}
