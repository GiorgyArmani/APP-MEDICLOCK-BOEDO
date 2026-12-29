import { redirect } from "next/navigation"
import { getCurrentDoctor } from "@/lib/actions/auth"
import { getDoctors } from "@/lib/actions/doctors"
import { getShifts } from "@/lib/actions/shifts"
import { Users } from "lucide-react"
import { CreateHonorariosDialog } from "@/components/admin/create-honorarios-dialog"
import { DoctorsGrid } from "@/components/admin/doctors-grid"

export default async function DoctorsPage() {
    const currentDoctor = await getCurrentDoctor()

    if (!currentDoctor) {
        redirect("/login")
    }

    if (currentDoctor.role !== "administrator") {
        redirect("/dashboard")
    }

    const [doctors, shifts] = await Promise.all([getDoctors(), getShifts()])

    return (
        <div className="container mx-auto px-4 py-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">Médicos</h1>
                    <p className="text-slate-600">Gestión de médicos del sistema. Haz clic en un médico para ver su calendario.</p>
                </div>
                <div className="flex flex-wrap items-center gap-4 text-slate-600">
                    <span className="flex items-center gap-2 font-medium">
                        <Users className="h-5 w-5" />
                        {doctors.length} usuarios registrados
                    </span>
                    <CreateHonorariosDialog />
                </div>
            </div>

            <DoctorsGrid doctors={doctors} shifts={shifts} />
        </div>
    )
}
