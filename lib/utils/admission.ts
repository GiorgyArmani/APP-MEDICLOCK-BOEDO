import type { AdmissionOrigin } from "../supabase/types"

export interface AdmissionInput {
    patientName: string
    documentNumber: string
    origin: AdmissionOrigin
}

/** Cleans and validates an admission typed by a doctor or by billing. */
export function parseAdmission(input: AdmissionInput) {
    const patient_name = input.patientName.trim().replace(/\s+/g, " ")
    const document_number = input.documentNumber.replace(/[\s.-]/g, "").toUpperCase()
    if (!patient_name || patient_name.length > 120) return { error: "Ingresa el nombre del paciente" }
    if (!/^[A-Z0-9]{6,15}$/.test(document_number)) return { error: "Número de documento inválido" }
    if (input.origin !== "derivacion" && input.origin !== "consultorio") return { error: "Selecciona el origen" }
    return { fields: { patient_name, document_number, origin: input.origin } }
}
