import { DocumentUploader } from "@/components/dashboard/document-uploader"
import { T } from "@/components/i18n/t"
import { getDoctorDocuments } from "@/lib/actions/documents"

/** `required`: shown in place of the panel until a new doctor uploads everything */
export async function DocumentsSection({ doctorId, required }: { doctorId: string; required?: boolean }) {
    const { documents, error } = await getDoctorDocuments(doctorId)

    return (
        <section className={required ? "container mx-auto space-y-6 px-4 py-8 sm:px-6" : "space-y-4"}>
            <div>
                {required ? (
                    <h1 className="text-3xl font-extrabold tracking-tight text-slate-900"><T k="documents.title" /></h1>
                ) : (
                    <h2 className="text-xl font-bold tracking-tight text-slate-900"><T k="documents.title" /></h2>
                )}
                <p className="mt-1.5 text-slate-600"><T k="documents.subtitle" /></p>
                {required && <p className="mt-1.5 font-semibold text-slate-900"><T k="documents.required" /></p>}
            </div>
            {error ? (
                <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"><T k="documents.loadFailed" /></p>
            ) : (
                <DocumentUploader documents={documents} />
            )}
        </section>
    )
}
