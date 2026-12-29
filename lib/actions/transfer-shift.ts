"use server"

import { getSupabaseAdminClient } from "@/lib/supabase/server"
import { getCurrentDoctor } from "@/lib/actions/auth"
import { notifyAssignment } from "@/lib/notifications/assignment"
import { shiftsOverlap } from "@/lib/utils"
import { getArgentinaTodayString } from "@/lib/utils/date-utils"
import { format, parseISO } from "date-fns"
import { revalidatePath } from "next/cache"

/** Doctors a shift can be transferred to. RLS hides other profiles from doctors, so only id and name are exposed. */
export async function getTransferCandidates(): Promise<{ id: string; full_name: string }[]> {
    const doctor = await getCurrentDoctor()
    if (!doctor) return []

    const supabase = await getSupabaseAdminClient()
    const { data, error } = await supabase
        .from("doctors")
        .select("id, full_name")
        .neq("role", "honorarios")
        .neq("id", doctor.id)
        .order("full_name")

    if (error) {
        console.error("Error fetching transfer candidates:", error)
        return []
    }
    return data
}

/** Hands an own, not yet started shift to another doctor, who has to confirm it like any new assignment. */
export async function transferShift(shiftId: string, targetDoctorId: string) {
    const doctor = await getCurrentDoctor()
    if (!doctor) return { error: "No autenticado" }
    if (targetDoctorId === doctor.id) return { error: "Elige a otro médico" }

    const supabase = await getSupabaseAdminClient()
    const [{ data: shift }, { data: target }] = await Promise.all([
        supabase.from("shifts").select("*").eq("id", shiftId).single(),
        supabase.from("doctors").select("id, full_name, email, phone_number, role").eq("id", targetDoctorId).single(),
    ])

    if (!shift) return { error: "Guardia no encontrada" }
    if (shift.doctor_id !== doctor.id) return { error: "No tienes permisos para transferir esta guardia" }
    if (!target || target.role === "honorarios") return { error: "Médico no encontrado" }
    if (shift.status !== "new" && shift.status !== "confirmed") return { error: "Esta guardia no se puede transferir" }
    if (shift.clock_in || shift.closed_at || shift.shift_date < getArgentinaTodayString()) {
        return { error: "No se puede transferir una guardia iniciada o pasada" }
    }

    const { data: sameDay, error: overlapError } = await supabase
        .from("shifts")
        .select("shift_hours, shift_category")
        .eq("doctor_id", target.id)
        .eq("shift_date", shift.shift_date)
        .eq("status", "confirmed")
    if (overlapError) return { error: overlapError.message }

    // Same exception as in shifts.ts: administrators may overlap when "remplazo_socios" is involved
    const conflict = sameDay.some((s) =>
        shiftsOverlap(s.shift_hours, shift.shift_hours) &&
        !(target.role === "administrator" && [s.shift_category, shift.shift_category].includes("remplazo_socios"))
    )
    if (conflict) return { error: `${target.full_name} ya tiene una guardia en ese horario` }

    // The filters repeat the checks above so a simultaneous check-in or reassignment is not overwritten
    const { data: updated, error } = await supabase
        .from("shifts")
        .update({ doctor_id: target.id, status: "new", shift_type: "assigned", updated_at: new Date().toISOString() })
        .eq("id", shiftId)
        .eq("doctor_id", doctor.id)
        .is("clock_in", null)
        .select("id")
    if (error) {
        console.error("Error transferring shift:", error)
        return { error: error.message }
    }
    if (updated.length === 0) return { error: "La guardia cambió mientras la transferías. Actualiza la página." }

    const date = format(parseISO(shift.shift_date), "dd/MM/yyyy")
    const { error: eventError } = await supabase.from("shift_events").insert({
        shift_id: shiftId,
        event_type: "transferred",
        doctor_id: doctor.id,
        notes: `Transferida por ${doctor.full_name} a ${target.full_name}`,
    })
    if (eventError) console.error("Error logging transfer:", eventError)

    const { error: notificationError } = await supabase.from("notifications").insert([
        {
            type: "shift_transferred",
            message: `${doctor.full_name} te transfirió la guardia del ${date} (${shift.shift_hours}). Confírmala o recházala.`,
            shift_id: shiftId,
            doctor_id: target.id,
        },
        {
            type: "shift_transferred",
            message: `${doctor.full_name} transfirió la guardia del ${date} (${shift.shift_hours}) a ${target.full_name}`,
            shift_id: shiftId,
            recipient_role: "administrator",
        },
    ])
    if (notificationError) console.error("Error notifying transfer:", notificationError)

    await notifyAssignment(target, [shift], doctor.full_name)

    revalidatePath("/admin")
    revalidatePath("/dashboard")
    return { success: true }
}
