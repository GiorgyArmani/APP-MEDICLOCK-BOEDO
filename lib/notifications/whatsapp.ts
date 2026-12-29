/**
 * WhatsApp notifications through Meta's Cloud API. Setup and template texts: WHATSAPP.md
 */

import { format, parseISO } from "date-fns"
import { SHIFT_TYPES } from "@/lib/constants/shift-types"
import type { Shift } from "@/lib/supabase/types"
import { toWhatsAppNumber } from "@/lib/utils/phone"

const API_URL = "https://graph.facebook.com/v26.0"

export type WhatsAppTemplate =
    | "guardia_asignada"
    | "recordatorio_guardia"
    | "guardias_sin_confirmar"
    | "mensaje_administracion"

export function isWhatsAppEnabled() {
    return Boolean(process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID)
}

/** True when Meta accepted the message. Later delivery failures reach the webhook. */
async function send(phone: string | null, message: Record<string, unknown>): Promise<boolean> {
    if (!isWhatsAppEnabled()) return false
    const to = toWhatsAppNumber(phone)
    if (!to) return false

    try {
        const response = await fetch(`${API_URL}/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`, {
            method: "POST",
            headers: {
                Authorization: `Bearer ${process.env.WHATSAPP_ACCESS_TOKEN}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({ messaging_product: "whatsapp", to, ...message }),
            signal: AbortSignal.timeout(10_000),
        })
        if (!response.ok) console.error("[WhatsApp] Rejected:", response.status, await response.text())
        return response.ok
    } catch (error) {
        console.error("[WhatsApp] Error sending message:", error)
        return false
    }
}

/** Free text: Meta only delivers it within 24 hours of the recipient's last message. */
export function sendWhatsAppText(phone: string | null, body: string) {
    return send(phone, { type: "text", text: { body: body.slice(0, 4096) } })
}

export function sendWhatsAppTemplate(phone: string | null, name: WhatsAppTemplate, params: string[]) {
    return send(phone, {
        type: "template",
        template: {
            name,
            language: { code: "es_AR" },
            components: [
                {
                    type: "body",
                    // Meta rejects line breaks in parameters and bodies over 1024 characters
                    parameters: params.map((param) => {
                        const text = param.replace(/\s+/g, " ").trim()
                        return { type: "text", text: text.length > 700 ? `${text.slice(0, 699)}…` : text }
                    }),
                },
            ],
        },
    })
}

const MAX_LISTED = 5

/** "15/01/2027 de 8-14 (Consultorio A 8-14); ... y 3 más" */
export function describeShifts(shifts: Shift[]): string {
    const listed = shifts.slice(0, MAX_LISTED).map((s) => {
        const label = SHIFT_TYPES.find((t) => t.value === s.shift_category)?.label ?? s.shift_category
        return `${format(parseISO(s.shift_date), "dd/MM/yyyy")} de ${s.shift_hours} (${label})`
    })
    const rest = shifts.length - listed.length
    return listed.join("; ") + (rest > 0 ? ` y ${rest} más` : "")
}
