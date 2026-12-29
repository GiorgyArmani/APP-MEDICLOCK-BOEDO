import Link from "next/link"
import { T } from "@/components/i18n/t"
import { DoctorTutorials } from "@/components/dashboard/doctor-tutorials"

export default function TutorialsPage() {
    return (
        <main className="container mx-auto space-y-6 px-4 py-8 sm:px-6">
            <div>
                <h1 className="text-3xl font-extrabold tracking-tight text-slate-900"><T k="nav.tutorials" /></h1>
                <p className="mt-1.5 text-slate-600"><T k="doctorTutorials.subtitle" /></p>
                <p className="mt-1.5 text-slate-600">
                    <T k="doctorTutorials.installAsk" />{" "}
                    <Link href="/instalar" className="font-semibold text-primary underline"><T k="doctorTutorials.installLink" /></Link>
                </p>
            </div>
            <DoctorTutorials />
        </main>
    )
}
