import { LiquidationForm } from "@/components/honorarios/liquidation-form"
import { LiquidationPicker } from "@/components/honorarios/liquidation-picker"
import { getLiquidationData } from "@/lib/actions/liquidation"
import { getDoctorsForHonorarios } from "@/lib/actions/shifts"
import { getArgentinaTodayString } from "@/lib/utils/date-utils"
import { endOfMonth, format, parseISO, startOfMonth } from "date-fns"

interface LiquidationPageProps {
    searchParams: Promise<{ doctor?: string; from?: string; to?: string }>
}

export default async function LiquidationPage({ searchParams }: LiquidationPageProps) {
    const params = await searchParams
    const today = parseISO(getArgentinaTodayString())
    const from = params.from || format(startOfMonth(today), "yyyy-MM-dd")
    const to = params.to || format(endOfMonth(today), "yyyy-MM-dd")

    const doctors = (await getDoctorsForHonorarios()).filter((d) => d.role !== "honorarios")
    const doctor = doctors.find((d) => d.id === params.doctor)
    const data = doctor ? await getLiquidationData(doctor.id, from, to) : null

    return (
        <main className="container mx-auto space-y-6 px-4 py-8">
            <div>
                <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">Liquidación</h1>
                <p className="mt-1.5 text-slate-600">Calcula horas e internaciones de un médico, guarda la liquidación y descarga el PDF</p>
            </div>
            {/* Keys reset the local edits when another doctor or period is loaded */}
            <LiquidationPicker
                key={`picker-${doctor?.id}-${from}-${to}`}
                doctors={doctors.map(({ id, full_name }) => ({ id, full_name }))}
                doctorId={doctor?.id ?? ""}
                from={from}
                to={to}
            />
            {data && "error" in data && (
                <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{data.error}</p>
            )}
            {doctor && data && !("error" in data) && (
                <LiquidationForm key={`form-${doctor.id}-${from}-${to}`} doctor={doctor} from={from} to={to} data={data} />
            )}
        </main>
    )
}
