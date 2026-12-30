import { redirect } from "next/navigation"
import { getCurrentDoctor } from "@/lib/actions/auth"
import { DocumentsSection } from "@/components/dashboard/documents-section"
import { Card } from "@/components/ui/card"
import { T } from "@/components/i18n/t"

export default async function ProfilePage() {
    const doctor = await getCurrentDoctor()

    if (!doctor) {
        redirect("/login")
    }

    return (
        <div className="container mx-auto space-y-8 px-4 py-8 sm:px-6">
            <div>
                <h1 className="text-3xl font-extrabold tracking-tight text-slate-900"><T k="profile.title" /></h1>
                <p className="mt-1.5 text-slate-600"><T k="profile.subtitle" /></p>
            </div>
            <Card className="p-5">
                <dl className="grid gap-4 sm:grid-cols-3">
                    <div>
                        <dt className="text-sm text-slate-500"><T k="profile.name" /></dt>
                        <dd className="font-semibold text-slate-900">{doctor.full_name}</dd>
                    </div>
                    <div>
                        <dt className="text-sm text-slate-500"><T k="common.email" /></dt>
                        <dd className="break-words font-semibold text-slate-900">{doctor.email}</dd>
                    </div>
                    <div>
                        <dt className="text-sm text-slate-500"><T k="profile.phone" /></dt>
                        <dd className="font-semibold text-slate-900">{doctor.phone_number || <T k="profile.noPhone" />}</dd>
                    </div>
                </dl>
            </Card>
            <DocumentsSection doctorId={doctor.id} />
        </div>
    )
}
