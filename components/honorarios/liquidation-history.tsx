"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { getLiquidationDetail, voidLiquidation } from "@/lib/actions/liquidation"
import type { LiquidationSummary } from "@/lib/supabase/types"
import { ConfirmButton } from "@/components/confirm-button"
import { DoctorCombobox } from "@/components/doctor-combobox"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { cn } from "@/lib/utils"
import { ARG_TIMEZONE } from "@/lib/utils/date-utils"
import { generateLiquidationPDF } from "@/lib/utils/export-utils"
import { formatDateOnly, formatMoney, LIQUIDATION_MODE_LABELS } from "@/lib/utils/liquidation"
import { Download } from "lucide-react"
import { toast } from "sonner"

export function LiquidationHistory({ liquidations }: { liquidations: LiquidationSummary[] }) {
    const router = useRouter()
    const [isPending, startTransition] = useTransition()
    const [doctorId, setDoctorId] = useState("all")

    const doctors = [...new Map(liquidations.map((l) => [l.doctor_id, { id: l.doctor_id, full_name: l.doctor_name }])).values()]
        .sort((a, b) => a.full_name.localeCompare(b.full_name))
    const visible = liquidations.filter((l) => doctorId === "all" || l.doctor_id === doctorId)
    const valid = visible.filter((l) => !l.voided_at)
    const total = valid.reduce((sum, l) => sum + l.total, 0)

    const handleDownload = (liquidation: LiquidationSummary) =>
        startTransition(async () => {
            const loaded = await getLiquidationDetail(liquidation.id)
            if ("error" in loaded) {
                toast.error(`Error: ${loaded.error}`)
                return
            }
            try {
                await generateLiquidationPDF(loaded.detail, liquidation.created_at, !!liquidation.voided_at)
            } catch (error) {
                console.error("Error generating liquidation PDF:", error)
                toast.error("Error al generar el PDF")
            }
        })

    const handleVoid = (id: string) =>
        startTransition(async () => {
            const result = await voidLiquidation(id)
            if (result.error) {
                toast.error(`Error: ${result.error}`)
                return
            }
            toast.success("Liquidación anulada")
            router.refresh()
        })

    return (
        <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <DoctorCombobox doctors={doctors} value={doctorId} onChange={setDoctorId} allLabel="Todos los médicos" className="w-full sm:w-72" />
                <p className="text-slate-600">
                    {valid.length} {valid.length === 1 ? "liquidación" : "liquidaciones"} · <strong className="text-lg tabular-nums text-slate-900">{formatMoney(total)}</strong>
                </p>
            </div>
            <Card className="overflow-hidden py-0">
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead className="pl-5">Médico</TableHead>
                            <TableHead>Período</TableHead>
                            <TableHead>Incluye</TableHead>
                            <TableHead>Liquidada</TableHead>
                            <TableHead className="text-right">Total</TableHead>
                            <TableHead><span className="sr-only">Acciones</span></TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {visible.length === 0 && (
                            <TableRow><TableCell colSpan={6} className="py-8 text-center text-slate-500">No hay liquidaciones guardadas en este período</TableCell></TableRow>
                        )}
                        {visible.map((l) => (
                            <TableRow key={l.id}>
                                <TableCell className="pl-5 font-semibold text-slate-900">
                                    {l.doctor_name}
                                    {l.voided_at && <Badge className="ml-2 border-red-200 bg-red-100 text-red-800">Anulada por {l.voided_by_name}</Badge>}
                                </TableCell>
                                <TableCell className="tabular-nums">{formatDateOnly(l.period_from)} – {formatDateOnly(l.period_to)}</TableCell>
                                <TableCell>{LIQUIDATION_MODE_LABELS[l.mode]}</TableCell>
                                <TableCell>
                                    <p className="tabular-nums">{new Date(l.created_at).toLocaleDateString("es-AR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: ARG_TIMEZONE })}</p>
                                    <p className="text-xs text-slate-500">{l.created_by_name}</p>
                                </TableCell>
                                <TableCell className={cn("text-right font-semibold tabular-nums", l.voided_at && "text-slate-500 line-through")}>{formatMoney(l.total)}</TableCell>
                                <TableCell className="pr-5">
                                    <div className="flex justify-end gap-2">
                                        <Button variant="outline" size="sm" onClick={() => handleDownload(l)} disabled={isPending} aria-label={`Descargar PDF de ${l.doctor_name}`}>
                                            <Download className="h-3.5 w-3.5" aria-hidden />
                                            PDF
                                        </Button>
                                        {!l.voided_at && (
                                            <ConfirmButton
                                                title="¿Anular esta liquidación?"
                                                description={`${l.doctor_name} · ${formatMoney(l.total)}. Quedará en el historial como anulada y el período se podrá liquidar de nuevo. No se puede deshacer.`}
                                                confirmLabel="Anular"
                                                onConfirm={() => handleVoid(l.id)}
                                                disabled={isPending}
                                                variant="ghost"
                                                size="sm"
                                                className="text-red-700"
                                            >
                                                Anular
                                            </ConfirmButton>
                                        )}
                                    </div>
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </Card>
        </div>
    )
}
