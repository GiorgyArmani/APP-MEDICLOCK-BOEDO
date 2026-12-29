import { NextResponse } from "next/server"
import { getAssignedShiftsByDoctor, isCronRequest } from "@/lib/cron"
import { sendMonthlyScheduleEmail } from "@/lib/notifications/email"
import { SHIFT_TYPES } from "@/lib/constants/shift-types"
import { getArgentinaTodayString } from "@/lib/utils/date-utils"
import { addMonths, startOfMonth, endOfMonth, format, parseISO, subDays, isSameDay } from "date-fns"
import { es } from "date-fns/locale"

// Force dynamic to ensure we get fresh date
export const dynamic = 'force-dynamic'

/** Emails each doctor the report of next month's shifts, 7 days before it starts. */
export async function GET(request: Request) {
    try {
        if (!isCronRequest(request)) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
        }

        const today = parseISO(getArgentinaTodayString())
        const startOfNextMonth = startOfMonth(addMonths(today, 1))
        const triggerDate = subDays(startOfNextMonth, 7)

        // Safe check: allow manual override via query param ?force=true
        const force = new URL(request.url).searchParams.get("force") === "true"

        if (!isSameDay(today, triggerDate) && !force) {
            return NextResponse.json({
                message: "Not the scheduled date",
                today: format(today, "yyyy-MM-dd"),
                triggerDate: format(triggerDate, "yyyy-MM-dd")
            })
        }

        const doctors = await getAssignedShiftsByDoctor(
            format(startOfNextMonth, "yyyy-MM-dd"),
            format(endOfMonth(startOfNextMonth), "yyyy-MM-dd")
        )
        const monthName = format(startOfNextMonth, "MMMM", { locale: es })
        const formattedMonth = monthName.charAt(0).toUpperCase() + monthName.slice(1)

        const results = await Promise.all(
            doctors.map(({ doctor, shifts }) =>
                sendMonthlyScheduleEmail(
                    doctor.email,
                    doctor.full_name,
                    formattedMonth,
                    shifts.map(s => ({
                        date: format(parseISO(s.shift_date), 'dd/MM/yyyy'),
                        hours: s.shift_hours,
                        category: SHIFT_TYPES.find((t) => t.value === s.shift_category)?.label ?? s.shift_category,
                        area: s.shift_area,
                        status: s.status === "confirmed" ? "Confirmada" : "Sin confirmar"
                    }))
                )
            )
        )

        const successful = results.filter(r => r.success).length
        const failed = results.length - successful
        console.log(`[Cron] Sent monthly schedules: ${successful} success, ${failed} failed`)

        return NextResponse.json({
            message: "Monthly schedules processed",
            total_doctors: doctors.length,
            successful,
            failed
        })

    } catch (error) {
        console.error("[Cron] Internal error:", error)
        return NextResponse.json({ error: "Internal server error" }, { status: 500 })
    }
}
