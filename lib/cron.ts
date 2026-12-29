import { getShiftsByDateRange } from "@/lib/actions/shifts"
import { getSupabaseAdminClient } from "@/lib/supabase/server"
import type { Doctor, Shift } from "@/lib/supabase/types"

export function isCronRequest(request: Request) {
    const secret = process.env.CRON_SECRET
    return Boolean(secret) && request.headers.get("authorization") === `Bearer ${secret}`
}

/** Confirmed and unconfirmed shifts of each doctor in the range, in chronological order. */
export async function getAssignedShiftsByDoctor(from: string, to: string): Promise<{ doctor: Doctor; shifts: Shift[] }[]> {
    const supabase = await getSupabaseAdminClient()
    const [shifts, { data: doctors, error }] = await Promise.all([
        getShiftsByDateRange(from, to),
        supabase.from("doctors").select("*"),
    ])
    if (error) throw error

    const assigned = shifts
        .filter((s) => s.status === "confirmed" || s.status === "new")
        .sort((a, b) => a.shift_date.localeCompare(b.shift_date) || parseInt(a.shift_hours) - parseInt(b.shift_hours))
    return doctors
        .map((doctor) => ({ doctor, shifts: assigned.filter((s) => s.doctor_id === doctor.id) }))
        .filter(({ shifts }) => shifts.length > 0)
}
