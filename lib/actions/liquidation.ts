"use server"

import { getSupabaseAdminClient } from "@/lib/supabase/server"
import { getCurrentDoctor } from "@/lib/actions/auth"
import { parseAdmission, type AdmissionInput } from "@/lib/utils/admission"
import { ARG_TIMEZONE, getArgentinaTodayString } from "@/lib/utils/date-utils"
import { doctorNameFields } from "@/lib/utils/names"
import { toWhatsAppNumber } from "@/lib/utils/phone"
import { ADMISSION_ORIGIN_LABELS, type LiquidationPDFData } from "@/lib/utils/export-utils"
import {
    ADMISSION_KEY,
    calculateLiquidation,
    formatDateOnly,
    HOLIDAY_KEY,
    paidHours,
    paysSameThing,
    type ExtraItem,
    type LiquidationMode,
    type PaidHours,
} from "@/lib/utils/liquidation"
import { SHIFT_TYPES } from "@/lib/constants/shift-types"
import type { BillingValue, Json, LiquidationSummary, Shift, ShiftAdmission } from "@/lib/supabase/types"
import { revalidatePath } from "next/cache"

export type LiquidationAdmission = ShiftAdmission & { shifts: Pick<Shift, "shift_date" | "shift_category"> }

export interface LiquidationData {
    shifts: Shift[]
    admissions: LiquidationAdmission[]
    values: BillingValue[]
    /** Not voided liquidations of the same doctor that share days with the period */
    previous: LiquidationSummary[]
}

const SUMMARY_COLUMNS = "id, doctor_id, doctor_name, period_from, period_to, mode, total, created_by_name, created_at, voided_at, voided_by_name"

async function requireBilling() {
    const user = await getCurrentDoctor()
    return user?.role === "administrator" || user?.role === "honorarios" ? user : null
}

/** Removing admissions and reopening shifts is up to administrators, not billing. */
async function requireAdmin() {
    const user = await getCurrentDoctor()
    return user?.role === "administrator" ? user : null
}

export async function getBillingValues(): Promise<{ values: BillingValue[]; error?: string }> {
    if (!(await requireBilling())) return { values: [], error: "No autorizado" }
    const supabase = await getSupabaseAdminClient()
    const { data, error } = await supabase.from("billing_values").select("*")
    if (error) {
        console.error("Error fetching billing values:", error)
        return { values: [], error: error.message }
    }
    return { values: data }
}

const isValidRate = (rate: number | null) =>
    rate === null || (typeof rate === "number" && Number.isFinite(rate) && rate >= 0 && rate < 1e10)

/** Saves only the given keys, so updated_at tells when each value really changed. */
export async function saveBillingValues(values: Record<string, number | null>) {
    if (!(await requireBilling())) return { error: "No autorizado" }
    const allowed = new Set<string>([...SHIFT_TYPES.map((st) => st.value), ADMISSION_KEY, HOLIDAY_KEY])
    const entries = Object.entries(values)
    if (entries.some(([key]) => !allowed.has(key))) return { error: "Valor desconocido" }
    if (entries.some(([, value]) => !isValidRate(value))) return { error: "Los valores deben ser números positivos" }

    const updated_at = new Date().toISOString()
    const supabase = await getSupabaseAdminClient()
    const { error } = await supabase.from("billing_values").upsert(entries.map(([key, value]) => ({ key, value, updated_at })))
    if (error) {
        console.error("Error saving billing values:", error)
        return { error: error.message }
    }
    revalidatePath("/honorarios", "layout")
    return { success: true }
}

export async function saveDoctorProfile(
    doctorId: string,
    input: { firstName: string; lastName: string; phoneNumber: string },
) {
    if (!(await requireBilling())) return { error: "No autorizado" }
    const name = doctorNameFields(input.firstName, input.lastName)
    if (!name) return { error: "Ingresa nombre y apellido" }
    const phone = input.phoneNumber.trim()
    if (phone && !toWhatsAppNumber(phone)) return { error: "El teléfono no es válido. Ejemplo: +54 9 11 1234-5678" }

    const supabase = await getSupabaseAdminClient()
    const { error } = await supabase
        .from("doctors")
        .update({ ...name, phone_number: phone || null, updated_at: new Date().toISOString() })
        .eq("id", doctorId)
    if (error) {
        console.error("Error saving doctor profile:", error)
        return { error: error.message }
    }
    revalidatePath("/honorarios", "layout")
    revalidatePath("/admin/doctors")
    return { success: true }
}

export async function getLiquidationData(doctorId: string, from: string, to: string): Promise<LiquidationData | { error: string }> {
    if (!(await requireBilling())) return { error: "No autorizado" }
    const isDate = /^\d{4}-\d{2}-\d{2}$/
    if (!isDate.test(from) || !isDate.test(to) || from > to) return { error: "El período no es válido" }

    const supabase = await getSupabaseAdminClient()
    const [shifts, admissions, values, previous] = await Promise.all([
        supabase
            .from("shifts")
            .select("*")
            .eq("doctor_id", doctorId)
            .eq("status", "confirmed")
            .gte("shift_date", from)
            .lte("shift_date", to)
            .lte("shift_date", getArgentinaTodayString())
            .order("shift_date"),
        supabase
            .from("shift_admissions")
            .select("*, shifts!inner(shift_date, shift_category)")
            .eq("doctor_id", doctorId)
            .gte("shifts.shift_date", from)
            .lte("shifts.shift_date", to)
            .order("created_at"),
        supabase.from("billing_values").select("*"),
        supabase
            .from("liquidations")
            .select(SUMMARY_COLUMNS)
            .eq("doctor_id", doctorId)
            .is("voided_at", null)
            .lte("period_from", to)
            .gte("period_to", from)
            .order("created_at", { ascending: false }),
    ])

    // Never liquidate on partial data
    const error = shifts.error || admissions.error || values.error || previous.error
    if (error) {
        console.error("Error fetching liquidation data:", error)
        return { error: `No se pudieron cargar los datos: ${error.message}` }
    }
    return {
        shifts: shifts.data as Shift[],
        admissions: admissions.data as unknown as LiquidationAdmission[],
        values: values.data as BillingValue[],
        previous: previous.data as LiquidationSummary[],
    }
}

/** Lets the doctor correct the admissions of a shift that was already closed. */
export async function reopenShift(shiftId: string) {
    const user = await requireAdmin()
    if (!user) return { error: "No autorizado" }

    const supabase = await getSupabaseAdminClient()
    const { error } = await supabase
        .from("shifts")
        .update({ closed_at: null, updated_at: new Date().toISOString() })
        .eq("id", shiftId)
    if (error) {
        console.error("Error reopening shift:", error)
        return { error: error.message }
    }
    await supabase.from("shift_events").insert({ shift_id: shiftId, event_type: "reopened", doctor_id: user.id })

    revalidatePath("/honorarios/liquidation")
    revalidatePath("/admin", "layout")
    revalidatePath("/dashboard/closing")
    return { success: true }
}

const describeAdmission = (a: Pick<ShiftAdmission, "patient_name" | "document_number" | "origin">) =>
    `${a.patient_name} (${a.document_number}, ${ADMISSION_ORIGIN_LABELS[a.origin]})`

/** Adds an admission, or corrects it when admissionId is given. Unlike the doctor, billing can do it on closed shifts. */
export async function saveAdmission(shiftId: string, input: AdmissionInput, admissionId?: string) {
    const user = await requireBilling()
    if (!user) return { error: "No autorizado" }
    const parsed = parseAdmission(input)
    if (parsed.error !== undefined) return { error: parsed.error }

    const supabase = await getSupabaseAdminClient()
    const { data: shift } = await supabase.from("shifts").select("doctor_id, status, shift_date").eq("id", shiftId).single()
    if (!shift?.doctor_id || shift.status !== "confirmed" || shift.shift_date > getArgentinaTodayString()) {
        return { error: "Selecciona una guardia confirmada que ya haya comenzado" }
    }

    let previous: ShiftAdmission | null = null
    if (admissionId) {
        const { data } = await supabase.from("shift_admissions").select("*").eq("id", admissionId).eq("shift_id", shiftId).single()
        if (!data) return { error: "La internación ya no existe. Actualiza la página." }
        previous = data
    }

    const { error } = previous
        ? await supabase.from("shift_admissions").update(parsed.fields).eq("id", previous.id)
        : await supabase.from("shift_admissions").insert({ shift_id: shiftId, doctor_id: shift.doctor_id, ...parsed.fields })
    if (error) {
        if (error.code === "23505") return { error: "Ese documento ya está registrado en esta guardia" }
        console.error("Error saving admission:", error)
        return { error: error.message }
    }

    const { error: eventError } = await supabase.from("shift_events").insert({
        shift_id: shiftId,
        event_type: previous ? "admission_edited" : "admission_added",
        doctor_id: user.id,
        notes: previous
            ? `${user.full_name} corrigió una internación: ${describeAdmission(previous)} → ${describeAdmission(parsed.fields)}`
            : `${user.full_name} agregó una internación: ${describeAdmission(parsed.fields)}`,
    })
    if (eventError) console.error("Error logging admission change:", eventError)

    revalidatePath("/honorarios/liquidation")
    revalidatePath("/dashboard/closing")
    return { success: true }
}

export async function getShiftAdmissions(shiftId: string): Promise<{ admissions: ShiftAdmission[]; error?: string }> {
    if (!(await requireAdmin())) return { admissions: [], error: "No autorizado" }
    const supabase = await getSupabaseAdminClient()
    const { data, error } = await supabase.from("shift_admissions").select("*").eq("shift_id", shiftId).order("created_at")
    if (error) {
        console.error("Error fetching shift admissions:", error)
        return { admissions: [], error: error.message }
    }
    return { admissions: data }
}

export async function removeAdmission(admissionId: string) {
    const user = await requireAdmin()
    if (!user) return { error: "No autorizado" }

    const supabase = await getSupabaseAdminClient()
    const { data: removed, error } = await supabase.from("shift_admissions").delete().eq("id", admissionId).select().maybeSingle()
    if (error) {
        console.error("Error removing admission:", error)
        return { error: error.message }
    }
    if (!removed) return { error: "La internación ya no existe. Actualiza la página." }

    const { error: eventError } = await supabase.from("shift_events").insert({
        shift_id: removed.shift_id,
        event_type: "admission_removed",
        doctor_id: user.id,
        notes: `${user.full_name} quitó una internación: ${describeAdmission(removed)}`,
    })
    if (eventError) console.error("Error logging admission change:", eventError)

    revalidatePath("/honorarios/liquidation")
    revalidatePath("/dashboard/closing")
    return { success: true }
}

export interface SaveLiquidationInput {
    doctorId: string
    from: string
    to: string
    mode: LiquidationMode
    admissionRate: number
    /** Hours, value and holiday surcharge of each shift, by shift id: billing can change all of them */
    hours: Record<string, PaidHours & { reason: string }>
    extras: ExtraItem[]
    /** Total on screen, to detect data that changed in the meantime */
    expectedTotal: number
    /** The user saw the previous liquidations of the period and wants another one */
    allowRepeated: boolean
}

/** Recalculates from the database, stores the result and returns the snapshot to issue the PDF. */
export async function saveLiquidation(
    input: SaveLiquidationInput,
): Promise<{ error: string } | { detail: LiquidationPDFData; createdAt: string }> {
    const user = await requireBilling()
    if (!user) return { error: "No autorizado" }
    if (!["hours", "admissions", "both"].includes(input.mode)) return { error: "Modo de liquidación inválido" }
    if (!isValidRate(input.admissionRate)) return { error: "Los valores deben ser números positivos" }

    const extras = input.extras.map((e) => ({ concept: e.concept.trim(), amount: e.amount }))
    if (extras.some((e) => !e.concept || !Number.isFinite(e.amount) || e.amount === 0)) {
        return { error: "Completa concepto y monto de cada adicional" }
    }

    const data = await getLiquidationData(input.doctorId, input.from, input.to)
    if ("error" in data) return data

    if (!input.allowRepeated && data.previous.some((p) => paysSameThing(p.mode, input.mode))) {
        return { error: "Este período ya fue liquidado. Actualiza la página para ver la liquidación anterior." }
    }

    const formatTime = (iso: string | null) =>
        iso ? new Date(iso).toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: ARG_TIMEZONE }) : "—"

    if (data.shifts.some((s) => !input.hours[s.id])) return { error: "Hay guardias nuevas en el período. Actualiza la página y revisa el total." }

    const shifts = data.shifts.map((shift) => {
        const { hours, rate, holidayPercent, reason } = input.hours[shift.id]
        const edited = hours !== paidHours(shift)
        return {
            date: formatDateOnly(shift.shift_date),
            label: SHIFT_TYPES.find((st) => st.value === shift.shift_category)?.label ?? shift.shift_category,
            clockIn: formatTime(shift.clock_in),
            clockOut: formatTime(shift.clock_out),
            hours,
            rate,
            holidayPercent,
            edited,
            ...(edited && { reason: String(reason ?? "").trim().slice(0, 200) }),
        }
    })
    if (input.mode !== "admissions") {
        for (const s of shifts) {
            if (!Number.isFinite(s.hours) || s.hours < 0) return { error: "Hay horas vacías o negativas" }
            if (s.edited && !s.reason) return { error: `Escribe el motivo del cambio de horas en la guardia del ${s.date} (${s.label})` }
            if (!isValidRate(s.rate) || !isValidRate(s.holidayPercent)) return { error: `Revisa el valor y el % de feriado de la guardia del ${s.date}` }
            if (s.hours > 0 && !s.rate) return { error: `Falta el valor de la hora en la guardia del ${s.date} (${s.label})` }
        }
    }

    const result = calculateLiquidation({
        mode: input.mode,
        shifts,
        admissionCount: data.admissions.length,
        admissionRate: input.admissionRate,
        extras,
    })
    if (result.admissionCount > 0 && input.admissionRate === 0) return { error: "Falta el valor por internación" }
    if (result.totalHours === 0 && result.admissionCount === 0 && extras.length === 0) return { error: "No hay nada para liquidar en este período" }
    if (result.total < 0) return { error: "El total no puede ser negativo" }
    if (result.total !== input.expectedTotal) return { error: "Las guardias o internaciones cambiaron. Actualiza la página y revisa el total." }

    const supabase = await getSupabaseAdminClient()
    const { data: doctor } = await supabase.from("doctors").select("full_name").eq("id", input.doctorId).single()
    if (!doctor) return { error: "Médico no encontrado" }

    // Only what is being paid: hours-only liquidations must not carry patient data
    const detail: LiquidationPDFData = {
        doctorName: doctor.full_name,
        period: `${formatDateOnly(input.from)} – ${formatDateOnly(input.to)}`,
        mode: input.mode,
        admissionRate: input.admissionRate,
        shifts: input.mode === "admissions" ? [] : shifts,
        admissions: input.mode === "hours" ? [] : data.admissions.map((a) => ({
            date: formatDateOnly(a.shifts.shift_date),
            patient: a.patient_name,
            document: a.document_number,
            origin: ADMISSION_ORIGIN_LABELS[a.origin],
        })),
        extras,
        result,
    }

    const { data: saved, error } = await supabase
        .from("liquidations")
        .insert({
            doctor_id: input.doctorId,
            doctor_name: doctor.full_name,
            period_from: input.from,
            period_to: input.to,
            mode: input.mode,
            total: result.total,
            detail: detail as unknown as Json,
            created_by_name: user.full_name,
        })
        .select("created_at")
        .single()
    if (error) {
        console.error("Error saving liquidation:", error)
        return { error: error.message }
    }

    revalidatePath("/honorarios", "layout")
    return { detail, createdAt: saved.created_at }
}

/** Liquidations whose period shares days with the range, newest first. */
export async function getLiquidations(from: string, to: string): Promise<{ liquidations: LiquidationSummary[]; error?: string }> {
    if (!(await requireBilling())) return { liquidations: [], error: "No autorizado" }
    const supabase = await getSupabaseAdminClient()
    // shortcut: Supabase returns at most 1000 rows, paginate if a range ever holds more
    const { data, error } = await supabase
        .from("liquidations")
        .select(SUMMARY_COLUMNS)
        .lte("period_from", to)
        .gte("period_to", from)
        .order("created_at", { ascending: false })
    if (error) {
        console.error("Error fetching liquidations:", error)
        return { liquidations: [], error: error.message }
    }
    return { liquidations: data as LiquidationSummary[] }
}

export async function getLiquidationDetail(id: string): Promise<{ error: string } | { detail: LiquidationPDFData }> {
    if (!(await requireBilling())) return { error: "No autorizado" }
    const supabase = await getSupabaseAdminClient()
    const { data, error } = await supabase.from("liquidations").select("detail").eq("id", id).single()
    if (error) {
        console.error("Error fetching liquidation detail:", error)
        return { error: error.message }
    }
    return { detail: data.detail as unknown as LiquidationPDFData }
}

/** Liquidations are never edited or deleted: a mistake is voided and liquidated again. */
export async function voidLiquidation(id: string) {
    const user = await requireBilling()
    if (!user) return { error: "No autorizado" }
    const supabase = await getSupabaseAdminClient()
    const { error } = await supabase
        .from("liquidations")
        .update({ voided_at: new Date().toISOString(), voided_by_name: user.full_name })
        .eq("id", id)
        .is("voided_at", null)
    if (error) {
        console.error("Error voiding liquidation:", error)
        return { error: error.message }
    }
    revalidatePath("/honorarios", "layout")
    return { success: true }
}
