"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { createDocumentUpload, notifyDocumentsReady } from "@/lib/actions/documents"
import { createClient } from "@/lib/supabase/client"
import {
    DOCUMENT_EXTENSIONS,
    DOCUMENT_KINDS,
    DOCUMENT_MAX_BYTES,
    DOCUMENTS_BUCKET,
    type DoctorDocument,
    type DocumentKind,
} from "@/lib/utils/documents"
import { DocumentViewer } from "@/components/document-viewer"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { useT } from "@/lib/i18n/language-provider"
import { cn } from "@/lib/utils"
import { Eye, Loader2, RefreshCw, Upload } from "lucide-react"
import { toast } from "sonner"

export function DocumentUploader({ documents }: { documents: DoctorDocument[] }) {
    const t = useT()
    const router = useRouter()
    const [uploading, setUploading] = useState<DocumentKind | null>(null)

    const upload = async (kind: DocumentKind, input: HTMLInputElement) => {
        const file = input.files?.[0]
        if (!file) return
        if (!DOCUMENT_EXTENSIONS[file.type] || file.size > DOCUMENT_MAX_BYTES) {
            toast.error(t("documents.invalidFile"))
            input.value = ""
            return
        }
        setUploading(kind)
        try {
            const permission = await createDocumentUpload(kind)
            if (permission.error !== undefined) throw new Error(permission.error)
            const { error } = await createClient()
                .storage.from(DOCUMENTS_BUCKET)
                .uploadToSignedUrl(permission.path, permission.token, file, { contentType: file.type })
            if (error) throw error
            // The document is already saved: a failed notice must not look like a failed upload
            await notifyDocumentsReady().catch((e) => console.error("Error notifying documents:", e))
            toast.success(t("documents.uploaded"))
            router.refresh()
        } catch (error) {
            console.error("Error uploading document:", error)
            toast.error(t("documents.uploadFailed"))
        } finally {
            input.value = ""
            setUploading(null)
        }
    }

    return (
        <div className="grid gap-4 md:grid-cols-2">
            {DOCUMENT_KINDS.map((kind) => {
                const document = documents.find((d) => d.kind === kind)
                const ActionIcon = uploading === kind ? Loader2 : document ? RefreshCw : Upload
                return (
                    <Card key={kind} className="gap-3 p-5">
                        <div className="flex items-center justify-between gap-2">
                            <h3 id={`document-${kind}-title`} className="font-bold text-slate-900">{t(`documents.${kind}`)}</h3>
                            <Badge className={document ? "border-emerald-200 bg-emerald-100 text-emerald-800" : "border-amber-200 bg-amber-100 text-amber-800"}>
                                {document ? t("documents.done") : t("documents.missing")}
                            </Badge>
                        </div>
                        <p className="text-sm text-slate-600">{t(`documents.${kind}Hint`)}</p>
                        <div className="relative mt-auto flex gap-2">
                            {/* The browser's own file control cannot be translated or styled, so the label stands in for it */}
                            <input
                                id={`document-${kind}`}
                                type="file"
                                className="peer sr-only"
                                aria-labelledby={`document-${kind}-title document-${kind}-action`}
                                accept={Object.keys(DOCUMENT_EXTENSIONS).join(",")}
                                disabled={uploading !== null}
                                onChange={(e) => upload(kind, e.currentTarget)}
                            />
                            <Button
                                asChild
                                variant={document ? "outline" : "default"}
                                className="h-11 flex-1 cursor-pointer peer-focus-visible:ring-[3px] peer-focus-visible:ring-ring/50 peer-disabled:pointer-events-none peer-disabled:opacity-50"
                            >
                                <label htmlFor={`document-${kind}`}>
                                    <ActionIcon className={cn(uploading === kind && "animate-spin")} aria-hidden />
                                    <span id={`document-${kind}-action`} aria-live="polite">
                                        {t(uploading === kind ? "documents.uploading" : document ? "documents.replace" : "documents.choose")}
                                    </span>
                                </label>
                            </Button>
                            {document && (
                                <Dialog>
                                    <DialogTrigger asChild>
                                        <Button variant="outline" className="h-11" aria-label={`${t("documents.view")} ${t(`documents.${kind}`)}`}>
                                            <Eye aria-hidden />
                                            {t("documents.view")}
                                        </Button>
                                    </DialogTrigger>
                                    <DialogContent className="max-h-[95dvh] sm:max-w-3xl">
                                        <DialogHeader>
                                            <DialogTitle>{t(`documents.${kind}`)}</DialogTitle>
                                            <DialogDescription>{t("documents.viewHint")}</DialogDescription>
                                        </DialogHeader>
                                        <DocumentViewer document={document} title={t(`documents.${kind}`)} />
                                    </DialogContent>
                                </Dialog>
                            )}
                        </div>
                    </Card>
                )
            })}
        </div>
    )
}
