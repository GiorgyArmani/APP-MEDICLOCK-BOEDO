import { NextResponse } from "next/server"
import { addDays, format, parseISO } from "date-fns"
import { getAssignedShiftsByDoctor, isCronRequest } from "@/lib/cron"
import { describeShifts, isWhatsAppEnabled, sendWhatsAppTemplate } from "@/lib/notifications/whatsapp"
import { ARG_TIMEZONE, getArgentinaTodayString } from "@/lib/utils/date-utils"

export const dynamic = "force-dynamic"

const PENDING_DAYS = 7

/**
 * WhatsApp reminders, twice a day (vercel.json): the morning run covers today's shifts and the
 * evening run tomorrow's. Both insist on unconfirmed shifts of the next days.
 * shortcut: a repeated cron call sends the reminders again, log sent ones if it becomes a problem
 */
export async function GET(request: Request) {
    if (!isCronRequest(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    if (!isWhatsAppEnabled()) return NextResponse.json({ error: "WhatsApp is not configured" }, { status: 503 })

    try {
        const today = getArgentinaTodayString()
        const inDays = (days: number) => format(addDays(parseISO(today), days), "yyyy-MM-dd")
        const hour = Number(new Date().toLocaleString("en-GB", { timeZone: ARG_TIMEZONE, hour: "2-digit" }))
        const isMorning = hour < 12
        const targetDate = isMorning ? today : inDays(1)

        const doctors = await getAssignedShiftsByDoctor(today, inDays(PENDING_DAYS))
        const results = await Promise.all(
            doctors.map(async ({ doctor, shifts }) => {
                const due = shifts.filter((s) => s.status === "confirmed" && s.shift_date === targetDate && !s.clock_in)
                const pending = shifts.filter((s) => s.status === "new")
                const sent: boolean[] = []
                if (due.length > 0) {
                    sent.push(await sendWhatsAppTemplate(doctor.phone_number, "recordatorio_guardia", [
                        doctor.full_name,
                        isMorning ? "hoy" : "mañana",
                        describeShifts(due),
                    ]))
                }
                if (pending.length > 0) {
                    sent.push(await sendWhatsAppTemplate(doctor.phone_number, "guardias_sin_confirmar", [
                        doctor.full_name,
                        describeShifts(pending),
                    ]))
                }
                return { name: doctor.full_name, sent }
            })
        )

        const summary = {
            sent: results.flatMap((r) => r.sent).filter(Boolean).length,
            // Usually a missing or invalid phone number
            notReached: results.filter((r) => r.sent.includes(false)).map((r) => r.name),
        }
        console.log("[Cron] WhatsApp reminders:", summary)
        return NextResponse.json(summary)
    } catch (error) {
        console.error("[Cron] Error in reminder job:", error)
        return NextResponse.json({ error: "Internal server error" }, { status: 500 })
    }
}
