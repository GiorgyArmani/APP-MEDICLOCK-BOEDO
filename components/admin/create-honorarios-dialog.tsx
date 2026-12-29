"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { createHonorariosAccount } from "@/lib/actions/auth"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { UserPlus } from "lucide-react"
import { toast } from "sonner"

export function CreateHonorariosDialog() {
    const router = useRouter()
    const [open, setOpen] = useState(false)
    const [isPending, startTransition] = useTransition()

    const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault()
        const form = new FormData(e.currentTarget)
        startTransition(async () => {
            const result = await createHonorariosAccount({
                firstName: form.get("firstName") as string,
                lastName: form.get("lastName") as string,
                email: form.get("email") as string,
            })
            if (result.error) {
                toast.error(`Error: ${result.error}`)
                return
            }
            if (result.emailSent) toast.success("Cuenta creada. Le enviamos un correo para definir su contraseña.")
            else toast.warning("Cuenta creada, pero falló el correo. Puede entrar con «¿Olvidaste tu contraseña?».")
            setOpen(false)
            router.refresh()
        })
    }

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button>
                    <UserPlus className="h-4 w-4" aria-hidden />
                    Cuenta de honorarios
                </Button>
            </DialogTrigger>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Crear cuenta de honorarios</DialogTitle>
                    <DialogDescription>Podrá ver guardias, internaciones con datos de pacientes y valores de todos los médicos.</DialogDescription>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                            <Label htmlFor="hon-first">Nombre</Label>
                            <Input id="hon-first" name="firstName" required />
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="hon-last">Apellido</Label>
                            <Input id="hon-last" name="lastName" required />
                        </div>
                        <div className="col-span-2 space-y-1.5">
                            <Label htmlFor="hon-email">Correo electrónico</Label>
                            <Input id="hon-email" name="email" type="email" required />
                        </div>
                    </div>
                    <DialogFooter className="gap-2">
                        <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={isPending}>Cancelar</Button>
                        <Button type="submit" disabled={isPending}>{isPending ? "Creando…" : "Crear cuenta"}</Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    )
}
