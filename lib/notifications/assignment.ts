import { format, parseISO } from "date-fns"
import type { Doctor, Shift } from "@/lib/supabase/types"
import { sendRecurringShiftAssignmentEmail, sendShiftAssignmentEmail } from "./email"
import { describeShifts, sendWhatsAppTemplate } from "./whatsapp"

/**
 * Tells a doctor about newly assigned shifts by WhatsApp. Transfers are also emailed;
 * other assignments only when WhatsApp could not be sent, so nobody is left uninformed.
 */
export async function notifyAssignment(
    doctor: Pick<Doctor, "full_name" | "email" | "phone_number">,
    shifts: Shift[],
    transferredFrom?: string,
) {
    const detail = describeShifts(shifts) + (transferredFrom ? `, transferida por ${transferredFrom}` : "")
    const sent = await sendWhatsAppTemplate(doctor.phone_number, "guardia_asignada", [doctor.full_name, detail])
    if (sent && !transferredFrom) return

    const [first] = shifts
    if (shifts.length > 1) {
        await sendRecurringShiftAssignmentEmail(
            doctor.email,
            doctor.full_name,
            first.shift_category,
            first.shift_area,
            first.shift_hours,
            shifts.map((s) => ({ date: format(parseISO(s.shift_date), "dd/MM/yyyy"), notes: s.notes ?? undefined })),
            first.notes ?? undefined,
        )
        return
    }
    await sendShiftAssignmentEmail({
        doctorName: doctor.full_name,
        doctorEmail: doctor.email,
        shiftCategory: first.shift_category,
        shiftArea: first.shift_area,
        shiftHours: first.shift_hours,
        shiftDate: format(parseISO(first.shift_date), "dd/MM/yyyy"),
        notes: first.notes ?? undefined,
        transferredFrom,
    })
}
