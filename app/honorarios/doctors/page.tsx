import { HonorariosDoctorsList } from "@/components/honorarios/honorarios-doctors-list"
import { getDoctorsForHonorarios } from "@/lib/actions/shifts"

export default async function HonorariosDoctorsPage() {
    const doctors = await getDoctorsForHonorarios()

    return (
        <main className="container mx-auto space-y-6 px-4 py-8">
            <div>
                <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">Médicos</h1>
                <p className="mt-1.5 text-slate-600">Datos de cada médico y acceso a su liquidación</p>
            </div>
            <HonorariosDoctorsList doctors={doctors.filter((d) => d.role !== "honorarios")} />
        </main>
    )
}
