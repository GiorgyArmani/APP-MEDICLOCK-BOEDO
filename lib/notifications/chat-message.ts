import { getSupabaseAdminClient } from "@/lib/supabase/server"
import type { Doctor } from "@/lib/supabase/types"

/** Saves a chat message and notifies the other side. Callers must have verified the sender. */
export async function insertChatMessage(
    doctorId: string,
    sender: Pick<Doctor, "id" | "role" | "full_name">,
    content: string,
    whatsappId?: string,
) {
    const supabase = await getSupabaseAdminClient()

    const { data, error } = await supabase
        .from("chat_messages")
        .insert({
            doctor_id: doctorId,
            sender_id: sender.id,
            content,
            is_read: false,
            whatsapp_id: whatsappId,
        })
        .select()
        .single()

    if (error) return { data: null, error }

    const { error: notificationError } = await supabase.from("notifications").insert({
        type: "new_chat_message",
        message: `Nuevo mensaje de ${sender.full_name}: "${content.substring(0, 50)}${content.length > 50 ? "..." : ""}"`,
        doctor_id: doctorId, // This is the thread ID (the doctor involved)
        recipient_role: sender.role === "administrator" ? null : "administrator",
        read: false,
    })
    if (notificationError) console.error("Error notifying chat message:", notificationError)

    return { data, error: null }
}
