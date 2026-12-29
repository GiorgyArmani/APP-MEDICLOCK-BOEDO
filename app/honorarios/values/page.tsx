import { BillingValuesForm } from "@/components/honorarios/billing-values-form"
import { getBillingValues } from "@/lib/actions/liquidation"

export default async function BillingValuesPage() {
    const { values, error } = await getBillingValues()

    return (
        <main className="container mx-auto space-y-6 px-4 py-8">
            <div>
                <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">Valores</h1>
                <p className="mt-1.5 text-slate-600">Se aplican a todos los médicos. Al liquidar puedes ajustarlos en cada guardia.</p>
            </div>
            {error ? (
                <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">No se pudieron cargar los valores: {error}</p>
            ) : (
                <BillingValuesForm values={values} />
            )}
        </main>
    )
}
