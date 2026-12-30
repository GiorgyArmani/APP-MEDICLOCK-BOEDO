"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { saveAdmission } from "@/lib/actions/liquidation"
import type { AdmissionOrigin, ShiftAdmission } from "@/lib/supabase/types"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { ADMISSION_ORIGIN_LABELS } from "@/lib/utils/export-utils"
import { Pencil, Plus } from "lucide-react"
import { toast } from "sonner"

interface AdmissionDialogProps {
    /** Shifts the admission can belong to */
    shifts: { id: string; label: string }[]
    /** Admission to correct; without it, a new one is added */
    admission?: ShiftAdmission
    onSaved?: () => void
}

/** Lets billing and administrators add or correct an admission without reopening the shift. */
export function AdmissionDialog({ shifts, admission, onSaved }: AdmissionDialogProps) {
    const router = useRouter()
    const [open, setOpen] = useState(false)
    const [isPending, startTransition] = useTransition()

    const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault()
        const form = new FormData(e.currentTarget)
        startTransition(async () => {
            const result = await saveAdmission(
                admission?.shift_id ?? (form.get("shift") as string),
                {
                    patientName: form.get("patientName") as string,
                    documentNumber: form.get("documentNumber") as string,
                    origin: form.get("origin") as AdmissionOrigin,
                },
                admission?.id,
            )
            if (result.error) {
                toast.error(`Error: ${result.error}`)
                return
            }
            toast.success(admission ? "Internación corregida" : "Internación agregada")
            setOpen(false)
            onSaved?.()
            router.refresh()
        })
    }

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                {admission ? (
                    <Button variant="ghost" size="icon" aria-label={`Corregir internación de ${admission.patient_name}`}>
                        <Pencil className="h-4 w-4" aria-hidden />
                    </Button>
                ) : (
                    <Button variant="outline" size="sm">
                        <Plus className="h-4 w-4" aria-hidden />
                        Agregar internación
                    </Button>
                )}
            </DialogTrigger>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>{admission ? "Corregir internación" : "Agregar internación"}</DialogTitle>
                    <DialogDescription>Quedará registrado que hiciste este cambio.</DialogDescription>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="space-y-4">
                    {!admission && (
                        <div className="space-y-1.5">
                            <Label htmlFor="admission-shift">Guardia</Label>
                            <Select name="shift" defaultValue={shifts.length === 1 ? shifts[0].id : undefined} required>
                                <SelectTrigger id="admission-shift" className="w-full"><SelectValue placeholder="Selecciona la guardia" /></SelectTrigger>
                                <SelectContent>
                                    {shifts.map((s) => <SelectItem key={s.id} value={s.id}>{s.label}</SelectItem>)}
                                </SelectContent>
                            </Select>
                        </div>
                    )}
                    <div className="space-y-1.5">
                        <Label htmlFor="admission-patient">Nombre y apellido del paciente</Label>
                        <Input id="admission-patient" name="patientName" defaultValue={admission?.patient_name} required maxLength={120} autoComplete="off" />
                    </div>
                    <div className="space-y-1.5">
                        <Label htmlFor="admission-document">Número de documento</Label>
                        <Input id="admission-document" name="documentNumber" defaultValue={admission?.document_number} required autoComplete="off" />
                    </div>
                    <div className="space-y-1.5">
                        <Label htmlFor="admission-origin">Origen</Label>
                        <Select name="origin" defaultValue={admission?.origin ?? "derivacion"}>
                            <SelectTrigger id="admission-origin" className="w-full"><SelectValue /></SelectTrigger>
                            <SelectContent>
                                {Object.entries(ADMISSION_ORIGIN_LABELS).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
                            </SelectContent>
                        </Select>
                    </div>
                    <DialogFooter className="gap-2">
                        <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={isPending}>Cancelar</Button>
                        <Button type="submit" disabled={isPending}>{isPending ? "Guardando…" : "Guardar"}</Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    )
}
