import { sendNotification } from "web-push"
import { getSupabaseAdminClient } from "@/lib/supabase/server"
import type { PushSubscriptionRow } from "@/lib/supabase/types"

export interface PushMessage {
    title: string
    body: string
    /** Page opened when the notification is tapped */
    url: string
    /** A new notification replaces the previous one with the same tag */
    tag: string
}

export function isPushEnabled() {
    return Boolean(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY)
}

/** True when the push service accepted the message. Forgets devices that uninstalled the app or revoked the permission. */
export async function sendPush(subscription: PushSubscriptionRow, message: PushMessage): Promise<boolean> {
    if (!isPushEnabled()) return false
    try {
        await sendNotification(
            { endpoint: subscription.endpoint, keys: { p256dh: subscription.p256dh, auth: subscription.auth } },
            JSON.stringify(message),
            {
                vapidDetails: {
                    subject: "https://mediclock.click",
                    publicKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!,
                    privateKey: process.env.VAPID_PRIVATE_KEY!,
                },
                // A reminder that arrives much later only confuses
                TTL: 30 * 60,
                urgency: "high",
                timeout: 10_000,
            },
        )
        return true
    } catch (error) {
        const status = (error as { statusCode?: number }).statusCode
        if (status === 404 || status === 410) {
            const supabase = await getSupabaseAdminClient()
            await supabase.from("push_subscriptions").delete().eq("endpoint", subscription.endpoint)
        } else {
            console.error("Error sending push:", status ?? error)
        }
        return false
    }
}
