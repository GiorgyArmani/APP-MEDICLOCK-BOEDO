"use client"

import { useTransition } from "react"
import { useRouter } from "next/navigation"
import { saveBillingValues } from "@/lib/actions/liquidation"
import type { BillingValue } from "@/lib/supabase/types"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { SHIFT_TYPES } from "@/lib/constants/shift-types"
import { ADMISSION_KEY, HOLIDAY_KEY } from "@/lib/utils/liquidation"
import { toast } from "sonner"

const SECTORS = [
    { area: "consultorio", title: "Consultorio" },
    { area: "internacion", title: "Internación" },
    { area: "piso", title: "Piso" },
    { area: "refuerzo", title: "Refuerzo" },
    { area: "completo", title: "Reemplazos" },
]

// Two shift types share the label "Noche Internación": number them
const shiftLabel = (type: (typeof SHIFT_TYPES)[number]) =>
    SHIFT_TYPES.filter((st) => st.label === type.label).length > 1 ? `${type.label} ${type.value.slice(-1)}` : type.label

const GROUPS = [
    ...SECTORS.map(({ area, title }) => ({
        title: `${title} ($ por hora)`,
        fields: SHIFT_TYPES.filter((st) => st.area === area).map((st) => ({ key: st.value as string, label: shiftLabel(st) })),
    })),
    {
        title: "Internaciones y feriados",
        fields: [
            { key: ADMISSION_KEY, label: "Valor por internación ($)" },
            { key: HOLIDAY_KEY, label: "Recargo por feriado (%)" },
        ],
    },
]

export function BillingValuesForm({ values }: { values: BillingValue[] }) {
    const router = useRouter()
    const [isPending, startTransition] = useTransition()
    const current = (key: string) => values.find((v) => v.key === key)?.value ?? null

    const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault()
        const form = new FormData(e.currentTarget)
        const changed = GROUPS.flatMap((g) => g.fields)
            .map(({ key }) => [key, form.get(key) === "" ? null : Number(form.get(key))] as const)
            .filter(([key, value]) => value !== current(key))
        if (changed.length === 0) {
            toast.info("No hay cambios para guardar")
            return
        }
        startTransition(async () => {
            const result = await saveBillingValues(Object.fromEntries(changed))
            if (result.error) {
                toast.error(`Error: ${result.error}`)
                return
            }
            toast.success(changed.length === 1 ? "1 valor actualizado" : `${changed.length} valores actualizados`)
            router.refresh()
        })
    }

    return (
        <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid items-start gap-6 md:grid-cols-2">
                {GROUPS.map((group) => (
                    <Card key={group.title}>
                        <CardHeader><CardTitle>{group.title}</CardTitle></CardHeader>
                        <CardContent className="space-y-3">
                            {group.fields.map(({ key, label }) => (
                                <div key={key} className="flex items-center justify-between gap-4">
                                    <Label htmlFor={key}>{label}</Label>
                                    <Input id={key} name={key} type="number" min="0" step="0.01" inputMode="decimal" placeholder="Sin definir" className="w-36 shrink-0 text-right tabular-nums" defaultValue={current(key) ?? ""} />
                                </div>
                            ))}
                        </CardContent>
                    </Card>
                ))}
            </div>
            <div className="flex justify-end">
                <Button type="submit" className="h-11 rounded-xl px-6" disabled={isPending}>{isPending ? "Guardando…" : "Guardar valores"}</Button>
            </div>
        </form>
    )
}
