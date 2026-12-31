import { DocumentUploader } from "@/components/dashboard/document-uploader"
import { T } from "@/components/i18n/t"
import { getDoctorDocuments } from "@/lib/actions/documents"

export async function DocumentsSection({ doctorId }: { doctorId: string }) {
    const { documents, error } = await getDoctorDocuments(doctorId)

    return (
        <section className="space-y-4">
            <div>
                <h2 className="text-xl font-bold tracking-tight text-slate-900"><T k="documents.title" /></h2>
                <p className="mt-1.5 text-slate-600"><T k="documents.subtitle" /></p>
            </div>
            {error ? (
                <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"><T k="documents.loadFailed" /></p>
            ) : (
                <DocumentUploader documents={documents} />
            )}
        </section>
    )
}
