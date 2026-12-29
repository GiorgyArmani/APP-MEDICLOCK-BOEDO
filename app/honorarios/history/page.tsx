import { LiquidationHistory } from "@/components/honorarios/liquidation-history"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { getLiquidations } from "@/lib/actions/liquidation"
import { getArgentinaTodayString } from "@/lib/utils/date-utils"
import { endOfMonth, format, parseISO, startOfMonth, subMonths } from "date-fns"

interface HistoryPageProps {
    searchParams: Promise<{ from?: string; to?: string }>
}

export default async function HistoryPage({ searchParams }: HistoryPageProps) {
    const params = await searchParams
    const today = parseISO(getArgentinaTodayString())
    const from = params.from || format(startOfMonth(subMonths(today, 2)), "yyyy-MM-dd")
    const to = params.to || format(endOfMonth(today), "yyyy-MM-dd")
    const { liquidations, error } = await getLiquidations(from, to)

    return (
        <main className="container mx-auto space-y-6 px-4 py-8">
            <div>
                <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">Historial de liquidaciones</h1>
                <p className="mt-1.5 text-slate-600">Todas las liquidaciones guardadas, con su PDF original</p>
            </div>
            <form className="flex flex-wrap items-end gap-3">
                <div className="space-y-1.5">
                    <Label htmlFor="history-from">Períodos desde</Label>
                    <Input id="history-from" name="from" type="date" defaultValue={from} required className="bg-white" />
                </div>
                <div className="space-y-1.5">
                    <Label htmlFor="history-to">Hasta</Label>
                    <Input id="history-to" name="to" type="date" defaultValue={to} required className="bg-white" />
                </div>
                <Button type="submit" variant="outline">Aplicar</Button>
            </form>
            {error ? (
                <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">No se pudo cargar el historial: {error}</p>
            ) : (
                <LiquidationHistory liquidations={liquidations} />
            )}
        </main>
    )
}
