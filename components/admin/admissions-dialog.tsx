"use client"

import { useEffect, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { getShiftAdmissions, removeAdmission, reopenShift } from "@/lib/actions/liquidation"
import type { Shift, ShiftAdmission } from "@/lib/supabase/types"
import { ConfirmButton } from "@/components/confirm-button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { ADMISSION_ORIGIN_LABELS } from "@/lib/utils/export-utils"
import { Trash2 } from "lucide-react"
import { toast } from "sonner"

interface AdmissionsDialogProps {
    shift: Shift
    open: boolean
    onOpenChange: (open: boolean) => void
}

/** Admissions of a shift for administrators: they remove them and reopen closed shifts. */
export function AdmissionsDialog({ shift, open, onOpenChange }: AdmissionsDialogProps) {
    const router = useRouter()
    const [isPending, startTransition] = useTransition()
    const [loaded, setLoaded] = useState<{ admissions: ShiftAdmission[]; error?: string } | null>(null)

    useEffect(() => {
        if (!open) return
        let active = true
        setLoaded(null)
        getShiftAdmissions(shift.id)
            .catch(() => ({ admissions: [], error: "Intenta nuevamente" }))
            .then((result) => active && setLoaded(result))
        return () => {
            active = false
        }
    }, [open, shift.id])

    const handleRemove = (id: string) =>
        startTransition(async () => {
            const result = await removeAdmission(id)
            if (result.error) {
                toast.error(`Error: ${result.error}`)
                return
            }
            toast.success("Internación quitada")
            setLoaded((current) => current && { admissions: current.admissions.filter((a) => a.id !== id) })
        })

    const handleReopen = () =>
        startTransition(async () => {
            const result = await reopenShift(shift.id)
            if (result.error) {
                toast.error(`Error: ${result.error}`)
                return
            }
            toast.success("Guardia reabierta: el médico puede corregir sus internaciones")
            onOpenChange(false)
            router.refresh()
        })

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Internaciones de la guardia</DialogTitle>
                    <DialogDescription>
                        {shift.closed_at ? "Guardia cerrada." : "Guardia sin cerrar: el médico todavía puede cambiarlas."} Quedará registrado quién hace cada cambio.
                    </DialogDescription>
                </DialogHeader>
                {!loaded ? (
                    <p className="py-6 text-center text-slate-500">Cargando…</p>
                ) : loaded.error ? (
                    <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">No se pudieron cargar las internaciones: {loaded.error}</p>
                ) : loaded.admissions.length === 0 ? (
                    <p className="py-6 text-center text-slate-500">No hay internaciones registradas</p>
                ) : (
                    <ul className="max-h-80 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200">
                        {loaded.admissions.map((a) => (
                            <li key={a.id} className="flex items-center gap-3 px-3 py-2">
                                <div className="min-w-0 flex-1 text-sm">
                                    <p className="truncate font-semibold text-slate-900">{a.patient_name}</p>
                                    <p className="tabular-nums text-slate-500">{a.document_number} · {ADMISSION_ORIGIN_LABELS[a.origin]}</p>
                                </div>
                                <ConfirmButton
                                    title="¿Quitar esta internación?"
                                    description={`Se eliminará el registro de ${a.patient_name} y no se pagará.`}
                                    confirmLabel="Quitar"
                                    onConfirm={() => handleRemove(a.id)}
                                    disabled={isPending}
                                    variant="ghost"
                                    size="icon"
                                    aria-label={`Quitar internación de ${a.patient_name}`}
                                >
                                    <Trash2 className="h-4 w-4 text-red-600" aria-hidden />
                                </ConfirmButton>
                            </li>
                        ))}
                    </ul>
                )}
                {shift.closed_at && (
                    <DialogFooter>
                        <ConfirmButton
                            title="¿Reabrir esta guardia?"
                            description="El médico podrá corregir las internaciones y deberá cerrarla de nuevo."
                            confirmLabel="Reabrir"
                            onConfirm={handleReopen}
                            disabled={isPending}
                            variant="outline"
                        >
                            Reabrir guardia
                        </ConfirmButton>
                    </DialogFooter>
                )}
            </DialogContent>
        </Dialog>
    )
}
