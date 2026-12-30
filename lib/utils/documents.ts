/** Private bucket created by documentos.sql. Each file lives at `<doctorId>/<kind>`. */
export const DOCUMENTS_BUCKET = "doctor-documents"

export const DOCUMENT_KINDS = ["dni", "matricula", "titulo", "cv"] as const
export type DocumentKind = (typeof DOCUMENT_KINDS)[number]

export const DOCUMENT_LABELS: Record<DocumentKind, string> = { dni: "DNI", matricula: "Matrícula", titulo: "Título", cv: "Currículum" }

/** Same limits as the bucket */
export const DOCUMENT_EXTENSIONS: Record<string, string> = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png" }
export const DOCUMENT_MAX_BYTES = 10 * 1024 * 1024

/** Doctors registered from this day on must upload everything before using the panel; for earlier ones it is optional. */
export const DOCUMENTS_REQUIRED_SINCE = "2026-12-30"

/** Notice for billing: a new doctor uploaded everything, so the GECLISA user can be created. */
export const DOCUMENTS_READY_NOTICE = "doctor_documents_ready"

export interface DoctorDocument {
    kind: DocumentKind
    mimeType: string
    uploadedAt: string
    viewUrl: string
    downloadUrl: string
}
