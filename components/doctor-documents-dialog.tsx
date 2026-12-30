"use client"

import { useState } from "react"
import { getDoctorDocuments } from "@/lib/actions/documents"
import type { Doctor } from "@/lib/supabase/types"
import { DOCUMENT_KINDS, DOCUMENT_LABELS, type DoctorDocument } from "@/lib/utils/documents"
import { DocumentViewer } from "@/components/document-viewer"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { ArrowLeft, Download, Eye, FileText } from "lucide-react"

/** DNI, license, degree and CV of a doctor, shared by the admin and honorarios panels. */
export function DoctorDocumentsDialog({ doctor }: { doctor: Doctor }) {
    const [result, setResult] = useState<Awaited<ReturnType<typeof getDoctorDocuments>> | null>(null)
    const [preview, setPreview] = useState<DoctorDocument | null>(null)

    // The links expire, so they are requested each time it opens
    const handleOpenChange = async (open: boolean) => {
        if (!open) return
        setResult(null)
        setPreview(null)
        setResult(await getDoctorDocuments(doctor.id).catch(() => ({ documents: [], error: "Revisa tu conexión" })))
    }

    return (
        <Dialog onOpenChange={handleOpenChange}>
            <DialogTrigger asChild>
                <Button variant="outline" size="sm" aria-label={`Documentos de ${doctor.full_name}`}>
                    <FileText className="h-3.5 w-3.5" aria-hidden />
                    Documentos
                </Button>
            </DialogTrigger>
            <DialogContent className="max-h-[95dvh] overflow-y-auto sm:max-w-3xl">
                <DialogHeader>
                    <DialogTitle>Documentos de {doctor.full_name}</DialogTitle>
                    <DialogDescription>Los sube el médico desde su cuenta.</DialogDescription>
                </DialogHeader>
                {!result ? (
                    <p role="status" className="py-6 text-center text-slate-500">Cargando…</p>
                ) : result.error ? (
                    <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">No se pudieron cargar los documentos: {result.error}</p>
                ) : preview ? (
                    <div className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <Button variant="outline" onClick={() => setPreview(null)} className="h-11">
                                <ArrowLeft aria-hidden />
                                Volver
                            </Button>
                            <p className="font-semibold text-slate-900">{DOCUMENT_LABELS[preview.kind]}</p>
                            <Button asChild variant="outline" className="h-11">
                                <a href={preview.downloadUrl}>
                                    <Download aria-hidden />
                                    Descargar
                                </a>
                            </Button>
                        </div>
                        <DocumentViewer document={preview} title={`${DOCUMENT_LABELS[preview.kind]} de ${doctor.full_name}`} />
                    </div>
                ) : (
                    <ul className="divide-y rounded-xl border">
                        {DOCUMENT_KINDS.map((kind) => {
                            const document = result.documents.find((d) => d.kind === kind)
                            return (
                                <li key={kind} className="flex flex-wrap items-center justify-between gap-2 p-3">
                                    <div>
                                        <p className="font-semibold text-slate-900">{DOCUMENT_LABELS[kind]}</p>
                                        <p className="text-xs text-slate-500">
                                            {document ? `Subido el ${new Date(document.uploadedAt).toLocaleDateString("es-AR")}` : "Todavía no lo subió"}
                                        </p>
                                    </div>
                                    {document && (
                                        <div className="flex gap-2">
                                            <Button size="sm" variant="outline" onClick={() => setPreview(document)} aria-label={`Ver ${DOCUMENT_LABELS[kind]}`}>
                                                <Eye className="h-3.5 w-3.5" aria-hidden />
                                                Ver
                                            </Button>
                                            <Button asChild size="sm" variant="outline">
                                                <a href={document.downloadUrl} aria-label={`Descargar ${DOCUMENT_LABELS[kind]}`}>
                                                    <Download className="h-3.5 w-3.5" aria-hidden />
                                                    Descargar
                                                </a>
                                            </Button>
                                        </div>
                                    )}
                                </li>
                            )
                        })}
                    </ul>
                )}
            </DialogContent>
        </Dialog>
    )
}
