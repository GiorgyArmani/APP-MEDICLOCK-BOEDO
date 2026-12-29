"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { saveDoctorProfile } from "@/lib/actions/liquidation"
import type { Doctor } from "@/lib/supabase/types"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Pencil } from "lucide-react"
import { toast } from "sonner"

/** Name and phone of a doctor, shared by the admin and honorarios panels. */
export function DoctorProfileDialog({ doctor }: { doctor: Doctor }) {
    const router = useRouter()
    const [open, setOpen] = useState(false)
    const [isPending, startTransition] = useTransition()

    const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault()
        const form = new FormData(e.currentTarget)
        startTransition(async () => {
            const result = await saveDoctorProfile(doctor.id, {
                firstName: form.get("firstName") as string,
                lastName: form.get("lastName") as string,
                phoneNumber: form.get("phoneNumber") as string,
            })
            if (result.error) {
                toast.error(`Error: ${result.error}`)
                return
            }
            toast.success("Perfil actualizado")
            setOpen(false)
            router.refresh()
        })
    }

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button variant="outline" size="sm" aria-label={`Editar perfil de ${doctor.full_name}`}>
                    <Pencil className="h-3.5 w-3.5" aria-hidden />
                    Editar perfil
                </Button>
            </DialogTrigger>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Perfil de {doctor.full_name}</DialogTitle>
                    <DialogDescription>
                        El nombre se muestra igual en toda la app.
                    </DialogDescription>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                            <Label htmlFor="firstName">Nombre</Label>
                            <Input id="firstName" name="firstName" defaultValue={doctor.first_name ?? ""} required />
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="lastName">Apellido</Label>
                            <Input id="lastName" name="lastName" defaultValue={doctor.last_name ?? ""} required />
                        </div>
                        <div className="col-span-2 space-y-1.5">
                            <Label htmlFor="phoneNumber">Teléfono (WhatsApp)</Label>
                            <Input id="phoneNumber" name="phoneNumber" type="tel" placeholder="+54 9 11 1234-5678" defaultValue={doctor.phone_number ?? ""} />
                        </div>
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
