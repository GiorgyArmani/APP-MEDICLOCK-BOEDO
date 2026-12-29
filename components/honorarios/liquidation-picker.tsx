"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { DoctorCombobox } from "@/components/doctor-combobox"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { endOfMonth, format, startOfMonth, subMonths } from "date-fns"
import { toast } from "sonner"

interface LiquidationPickerProps {
    doctors: { id: string; full_name: string }[]
    doctorId: string
    from: string
    to: string
}

export function LiquidationPicker({ doctors, ...initial }: LiquidationPickerProps) {
    const router = useRouter()
    const [isPending, startTransition] = useTransition()
    const [doctorId, setDoctorId] = useState(initial.doctorId)
    const [from, setFrom] = useState(initial.from)
    const [to, setTo] = useState(initial.to)

    const setMonth = (date: Date) => {
        setFrom(format(startOfMonth(date), "yyyy-MM-dd"))
        setTo(format(endOfMonth(date), "yyyy-MM-dd"))
    }

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault()
        if (!doctorId) {
            toast.error("Selecciona un médico")
            return
        }
        startTransition(() => router.push(`/honorarios/liquidation?doctor=${doctorId}&from=${from}&to=${to}`))
    }

    return (
        <form onSubmit={handleSubmit} className="flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5">
            <div className="w-full space-y-1.5 sm:w-72">
                <Label htmlFor="liquidation-doctor">Médico</Label>
                <DoctorCombobox id="liquidation-doctor" doctors={doctors} value={doctorId} onChange={setDoctorId} />
            </div>
            <div className="space-y-1.5">
                <Label htmlFor="liquidation-from">Desde</Label>
                <Input id="liquidation-from" type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} required />
            </div>
            <div className="space-y-1.5">
                <Label htmlFor="liquidation-to">Hasta</Label>
                <Input id="liquidation-to" type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} required />
            </div>
            <Button type="button" variant="outline" onClick={() => setMonth(new Date())}>Este mes</Button>
            <Button type="button" variant="outline" onClick={() => setMonth(subMonths(new Date(), 1))}>Mes anterior</Button>
            <Button type="submit" disabled={isPending} className="sm:ml-auto">{isPending ? "Cargando…" : "Ver liquidación"}</Button>
        </form>
    )
}
