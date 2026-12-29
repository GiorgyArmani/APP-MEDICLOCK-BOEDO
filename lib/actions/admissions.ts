"use server"

import { getSupabaseAdminClient, getSupabaseServerClient } from "@/lib/supabase/server"
import { getCurrentDoctor } from "@/lib/actions/auth"
import { getArgentinaTodayString } from "@/lib/utils/date-utils"
import type { AdmissionOrigin, Shift, ShiftAdmission } from "@/lib/supabase/types"
import { format, parseISO, startOfMonth, subMonths } from "date-fns"
import { revalidatePath } from "next/cache"

export type ClosingShift = Shift & { shift_admissions: ShiftAdmission[] }

/** Own confirmed shifts since the start of last month, with their admissions (patient data: RLS applies). */
export async function getShiftsToClose(): Promise<{ shifts: ClosingShift[]; error?: string }> {
    const doctor = await getCurrentDoctor()
    if (!doctor) return { shifts: [], error: "No autenticado" }

    const today = getArgentinaTodayString()
    const supabase = await getSupabaseServerClient()
    const { data, error } = await supabase
        .from("shifts")
        .select("*, shift_admissions(*)")
        .eq("doctor_id", doctor.id)
        .eq("status", "confirmed")
        .gte("shift_date", format(startOfMonth(subMonths(parseISO(today), 1)), "yyyy-MM-dd"))
        .lte("shift_date", today)
        .order("shift_date", { ascending: false })

    if (error) {
        console.error("Error fetching shifts to close:", error)
        return { shifts: [], error: error.message }
    }
    return { shifts: data as unknown as ClosingShift[] }
}

async function getOwnOpenShift(shiftId: string) {
    const doctor = await getCurrentDoctor()
    if (!doctor) return { error: "No autenticado" }

    const supabase = await getSupabaseAdminClient()
    const { data: shift } = await supabase.from("shifts").select("*").eq("id", shiftId).single()
    if (!shift || shift.doctor_id !== doctor.id) return { error: "Guardia no encontrada" }
    if (shift.status !== "confirmed" || shift.shift_date > getArgentinaTodayString()) {
        return { error: "Solo puedes cerrar guardias confirmadas que ya comenzaron" }
    }
    if (shift.closed_at) return { error: "La guardia ya está cerrada" }
    return { supabase, shift, doctorId: doctor.id }
}

export async function addAdmission(
    shiftId: string,
    input: { patientName: string; documentNumber: string; origin: AdmissionOrigin },
) {
    const patientName = input.patientName.trim().replace(/\s+/g, " ")
    const documentNumber = input.documentNumber.replace(/[\s.-]/g, "").toUpperCase()
    if (!patientName || patientName.length > 120) return { error: "Ingresa el nombre del paciente" }
    if (!/^[A-Z0-9]{6,15}$/.test(documentNumber)) return { error: "Número de documento inválido" }
    if (input.origin !== "derivacion" && input.origin !== "consultorio") return { error: "Selecciona el origen" }

    const own = await getOwnOpenShift(shiftId)
    if (own.error !== undefined) return { error: own.error }

    const { error } = await own.supabase.from("shift_admissions").insert({
        shift_id: shiftId,
        doctor_id: own.doctorId,
        patient_name: patientName,
        document_number: documentNumber,
        origin: input.origin,
    })
    if (error) {
        if (error.code === "23505") return { error: "Ese documento ya está registrado en esta guardia" }
        console.error("Error adding admission:", error)
        return { error: error.message }
    }

    revalidatePath("/dashboard/closing")
    return { success: true }
}

export async function deleteAdmission(shiftId: string, admissionId: string) {
    const own = await getOwnOpenShift(shiftId)
    if (own.error !== undefined) return { error: own.error }

    const { error } = await own.supabase
        .from("shift_admissions")
        .delete()
        .eq("id", admissionId)
        .eq("shift_id", shiftId)
        .eq("doctor_id", own.doctorId)
    if (error) {
        console.error("Error deleting admission:", error)
        return { error: error.message }
    }

    revalidatePath("/dashboard/closing")
    return { success: true }
}

export async function closeShift(shiftId: string) {
    const own = await getOwnOpenShift(shiftId)
    if (own.error !== undefined) return { error: own.error }
    if (own.shift.clock_in && !own.shift.clock_out) return { error: "Marca la salida antes de cerrar la guardia" }

    const now = new Date().toISOString()
    const { error } = await own.supabase.from("shifts").update({ closed_at: now, updated_at: now }).eq("id", shiftId)
    if (error) {
        console.error("Error closing shift:", error)
        return { error: error.message }
    }
    await own.supabase.from("shift_events").insert({ shift_id: shiftId, event_type: "closed", doctor_id: own.doctorId })

    revalidatePath("/dashboard/closing")
    return { success: true }
}
