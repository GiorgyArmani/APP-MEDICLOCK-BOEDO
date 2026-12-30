"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { createDocumentUpload } from "@/lib/actions/documents"
import { createClient } from "@/lib/supabase/client"
import {
    DOCUMENT_EXTENSIONS,
    DOCUMENT_KINDS,
    DOCUMENT_MAX_BYTES,
    DOCUMENTS_BUCKET,
    type DoctorDocument,
    type DocumentKind,
} from "@/lib/utils/documents"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useT } from "@/lib/i18n/language-provider"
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
        <div className="grid gap-4 md:grid-cols-3">
            {DOCUMENT_KINDS.map((kind) => {
                const document = documents.find((d) => d.kind === kind)
                return (
                    <Card key={kind} className="gap-3 p-5">
                        <div className="flex items-center justify-between gap-2">
                            <Label htmlFor={`document-${kind}`} className="text-base font-bold">{t(`documents.${kind}`)}</Label>
                            <Badge className={document ? "border-emerald-200 bg-emerald-100 text-emerald-800" : "border-amber-200 bg-amber-100 text-amber-800"}>
                                {document ? t("documents.done") : t("documents.missing")}
                            </Badge>
                        </div>
                        <p className="text-sm text-slate-600">{t(`documents.${kind}Hint`)}</p>
                        <Input
                            id={`document-${kind}`}
                            type="file"
                            accept={Object.keys(DOCUMENT_EXTENSIONS).join(",")}
                            disabled={uploading !== null}
                            onChange={(e) => upload(kind, e.currentTarget)}
                        />
                        {uploading === kind && <p role="status" className="text-sm text-slate-600">{t("documents.uploading")}</p>}
                        {document && (
                            <Button asChild variant="outline" size="sm" className="self-start">
                                <a href={document.viewUrl} target="_blank" rel="noopener noreferrer">{t("documents.view")}</a>
                            </Button>
                        )}
                    </Card>
                )
            })}
        </div>
    )
}
