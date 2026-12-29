import { NextResponse } from "next/server"
import { isCronRequest } from "@/lib/cron"
import { isPushEnabled, sendPush } from "@/lib/notifications/push"
import { SHIFT_TYPES } from "@/lib/constants/shift-types"
import { getSupabaseAdminClient } from "@/lib/supabase/server"
import { getArgentinaValidationDates } from "@/lib/utils/date-utils"
import { scheduledHours, shiftStart } from "@/lib/utils/liquidation"
import { dueReminder, type ReminderKind } from "@/lib/utils/reminders"

export const dynamic = "force-dynamic"

const text = (kind: ReminderKind, label: string, start: number) =>
    ({
        before_start: { title: `Tu guardia empieza a las ${start}`, body: `${label}. Marca la entrada al llegar.` },
        missing_clock_in: { title: "Falta marcar la entrada", body: `${label} empezó a las ${start}. Con más de 35 minutos de tardanza no se paga la primera hora.` },
        shift_end: { title: "Terminó tu guardia", body: `${label}. Marca la salida y carga las internaciones.` },
        missing_clock_out: { title: "Falta marcar la salida", body: `${label}. Sin la salida no se pueden calcular tus horas.` },
    })[kind]

/** Push reminders to check in and out. Called every 5 minutes by Supabase (recordatorios.sql). */
export async function GET(request: Request) {
    if (!isCronRequest(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    if (!isPushEnabled()) return NextResponse.json({ error: "Push is not configured" }, { status: 503 })

    const now = Date.now()
    const supabase = await getSupabaseAdminClient()
    // Night shifts end the day after their date and tomorrow's never start within 10 minutes of today
    const [yesterday, today] = getArgentinaValidationDates()
    const [shifts, subscriptions, admins] = await Promise.all([
        supabase.from("shifts").select("*").eq("status", "confirmed").is("clock_out", null).gte("shift_date", yesterday).lte("shift_date", today),
        supabase.from("push_subscriptions").select("*"),
        supabase.from("doctors").select("id").eq("role", "administrator"),
    ])
    const error = shifts.error || subscriptions.error || admins.error
    if (error) {
        console.error("[Cron] Error loading shift reminders:", error)
        return NextResponse.json({ error: "Internal server error" }, { status: 500 })
    }

    const results = await Promise.all(
        shifts.data!.map(async (shift) => {
            const hours = scheduledHours(shift.shift_hours)
            const devices = subscriptions.data!.filter((s) => s.doctor_id === shift.doctor_id)
            if (!shift.doctor_id || hours === null || devices.length === 0) return 0

            const start = shiftStart(shift)
            const kind = dueReminder(
                { start, end: start + hours * 3_600_000, clockedIn: !!shift.clock_in, clockedOut: !!shift.clock_out },
                now,
            )
            if (!kind) return 0

            // The primary key makes the second run fail here instead of sending it again
            const { error: logError } = await supabase
                .from("shift_reminders")
                .insert({ shift_id: shift.id, doctor_id: shift.doctor_id, kind })
            if (logError) {
                if (logError.code !== "23505") console.error("[Cron] Error logging reminder:", logError)
                return 0
            }

            const label = SHIFT_TYPES.find((st) => st.value === shift.shift_category)?.label ?? shift.shift_category
            const url = admins.data!.some((a) => a.id === shift.doctor_id) ? "/admin/my-shifts" : "/dashboard"
            const sent = await Promise.all(
                devices.map((d) => sendPush(d, { ...text(kind, label, parseInt(shift.shift_hours, 10)), url, tag: shift.id })),
            )
            return sent.filter(Boolean).length
        }),
    )
    return NextResponse.json({ sent: results.reduce((sum, n) => sum + n, 0) })
}
