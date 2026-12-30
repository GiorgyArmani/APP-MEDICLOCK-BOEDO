"use server"

import { getSupabaseAdminClient } from "@/lib/supabase/server"
import { getCurrentDoctor } from "@/lib/actions/auth"
import {
    DOCUMENT_EXTENSIONS,
    DOCUMENT_KINDS,
    DOCUMENT_LABELS,
    DOCUMENTS_BUCKET,
    DOCUMENTS_READY_NOTICE,
    DOCUMENTS_REQUIRED_SINCE,
    type DoctorDocument,
    type DocumentKind,
} from "@/lib/utils/documents"

const LINK_SECONDS = 60 * 60

/** One-time permission to upload an own document. The browser sends the file straight to storage. */
export async function createDocumentUpload(kind: DocumentKind) {
    const doctor = await getCurrentDoctor()
    if (!doctor) return { error: "No autenticado" }
    if (!DOCUMENT_KINDS.includes(kind)) return { error: "Documento no válido" }

    const supabase = await getSupabaseAdminClient()
    const { data, error } = await supabase.storage
        .from(DOCUMENTS_BUCKET)
        .createSignedUploadUrl(`${doctor.id}/${kind}`, { upsert: true })
    if (error) {
        console.error("Error creating document upload:", error)
        return { error: error.message }
    }
    return { path: data.path, token: data.token }
}

/** Documents of a doctor with temporary links: their own, or anyone's for administrators and billing. */
export async function getDoctorDocuments(doctorId: string): Promise<{ documents: DoctorDocument[]; error?: string }> {
    const user = await getCurrentDoctor()
    if (!user || (user.id !== doctorId && user.role !== "administrator" && user.role !== "honorarios")) {
        return { documents: [], error: "No autorizado" }
    }

    const supabase = await getSupabaseAdminClient()
    const { data: doctor } = await supabase.from("doctors").select("full_name").eq("id", doctorId).single()
    if (!doctor) return { documents: [], error: "Médico no encontrado" }

    const bucket = supabase.storage.from(DOCUMENTS_BUCKET)
    const { data: files, error } = await bucket.list(doctorId)
    if (error) {
        console.error("Error listing documents:", error)
        return { documents: [], error: error.message }
    }

    try {
        const documents = await Promise.all(
            DOCUMENT_KINDS.flatMap((kind) => {
                const file = files.find((f) => f.name === kind)
                if (!file) return []
                const path = `${doctorId}/${kind}`
                const mimeType: string = file.metadata?.mimetype ?? ""
                const fileName = `${DOCUMENT_LABELS[kind]} - ${doctor.full_name}.${DOCUMENT_EXTENSIONS[mimeType] ?? "pdf"}`
                return [
                    (async () => {
                        const [view, download] = await Promise.all([
                            bucket.createSignedUrl(path, LINK_SECONDS),
                            bucket.createSignedUrl(path, LINK_SECONDS, { download: fileName }),
                        ])
                        if (view.error || download.error) throw view.error ?? download.error
                        return { kind, mimeType, uploadedAt: file.updated_at, viewUrl: view.data.signedUrl, downloadUrl: download.data.signedUrl }
                    })(),
                ]
            }),
        )
        return { documents }
    } catch (error) {
        console.error("Error signing documents:", error)
        return { documents: [], error: "No se pudieron abrir los documentos" }
    }
}

/** Whether the logged-in doctor still has to upload documents before using the panel. */
export async function mustUploadDocuments() {
    const doctor = await getCurrentDoctor()
    return !!doctor && doctor.created_at >= DOCUMENTS_REQUIRED_SINCE && (await hasPendingDocuments())
}

/** Whether the logged-in doctor has not uploaded every document yet. */
export async function hasPendingDocuments() {
    const doctor = await getCurrentDoctor()
    if (doctor?.role !== "doctor") return false

    // A storage failure must not keep doctors from clocking in
    return (await hasEveryDocument(doctor.id)) === false
}

/** null when the storage does not answer */
async function hasEveryDocument(doctorId: string) {
    const supabase = await getSupabaseAdminClient()
    const { data: files, error } = await supabase.storage.from(DOCUMENTS_BUCKET).list(doctorId)
    if (error) {
        console.error("Error checking documents:", error)
        return null
    }
    return DOCUMENT_KINDS.every((kind) => files.some((f) => f.name === kind))
}

/** Tells every billing account, once, that the logged-in new doctor uploaded everything. Called after each upload. */
export async function notifyDocumentsReady() {
    const doctor = await getCurrentDoctor()
    if (doctor?.role !== "doctor" || doctor.created_at < DOCUMENTS_REQUIRED_SINCE) return
    if (!(await hasEveryDocument(doctor.id))) return

    const supabase = await getSupabaseAdminClient()
    // The email identifies the doctor: replacing a document later must not announce them again
    const { data: previous, error: previousError } = await supabase
        .from("notifications")
        .select("id")
        .eq("type", DOCUMENTS_READY_NOTICE)
        .like("message", `%(${doctor.email})%`)
        .limit(1)
    const { data: recipients, error: recipientsError } = await supabase.from("doctors").select("id").eq("role", "honorarios")
    if (previousError || recipientsError) {
        console.error("Error preparing documents notice:", previousError ?? recipientsError)
        return
    }
    if (previous.length > 0 || recipients.length === 0) return

    const { error } = await supabase.from("notifications").insert(
        recipients.map(({ id }) => ({
            type: DOCUMENTS_READY_NOTICE,
            message: `${doctor.full_name} (${doctor.email}) subió sus documentos. Revísalos y crea su usuario de GECLISA.`,
            doctor_id: id,
        })),
    )
    if (error) console.error("Error notifying documents:", error)
}
