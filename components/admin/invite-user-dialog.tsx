"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { inviteUser } from "@/lib/actions/auth"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { UserPlus } from "lucide-react"
import { toast } from "sonner"

type InvitedRole = "doctor" | "honorarios"

const ROLE_HINTS: Record<InvitedRole, string> = {
    doctor: "Verá sus guardias y las guardias libres.",
    honorarios: "Podrá ver guardias, internaciones con datos de pacientes y valores de todos los médicos.",
}

export function InviteUserDialog() {
    const router = useRouter()
    const [open, setOpen] = useState(false)
    const [role, setRole] = useState<InvitedRole>("doctor")
    const [isPending, startTransition] = useTransition()

    const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault()
        const form = new FormData(e.currentTarget)
        startTransition(async () => {
            const result = await inviteUser({
                role,
                firstName: form.get("firstName") as string,
                lastName: form.get("lastName") as string,
                email: form.get("email") as string,
                phoneNumber: (form.get("phoneNumber") as string) ?? "",
            })
            if (result.error) {
                toast.error(`Error: ${result.error}`)
                return
            }
            if (result.emailSent) toast.success("Invitación enviada. La persona crea su contraseña desde el correo.")
            else toast.warning("Cuenta creada, pero falló el correo. Puede entrar con «¿Olvidaste tu contraseña?».")
            setOpen(false)
            setRole("doctor")
            router.refresh()
        })
    }

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button>
                    <UserPlus className="h-4 w-4" aria-hidden />
                    Invitar usuario
                </Button>
            </DialogTrigger>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Invitar usuario</DialogTitle>
                    <DialogDescription>Le enviamos un correo para que cree su contraseña.</DialogDescription>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                        <div className="col-span-2 space-y-1.5">
                            <Label htmlFor="invite-role">Tipo de cuenta</Label>
                            <Select value={role} onValueChange={(value) => setRole(value as InvitedRole)}>
                                <SelectTrigger id="invite-role" className="w-full" aria-describedby="invite-role-hint">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="doctor">Médico</SelectItem>
                                    <SelectItem value="honorarios">Honorarios</SelectItem>
                                </SelectContent>
                            </Select>
                            <p id="invite-role-hint" className="text-xs text-muted-foreground">{ROLE_HINTS[role]}</p>
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="invite-first">Nombre</Label>
                            <Input id="invite-first" name="firstName" required />
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="invite-last">Apellido</Label>
                            <Input id="invite-last" name="lastName" required />
                        </div>
                        <div className="col-span-2 space-y-1.5">
                            <Label htmlFor="invite-email">Correo electrónico</Label>
                            <Input id="invite-email" name="email" type="email" required />
                        </div>
                        {role === "doctor" && (
                            <div className="col-span-2 space-y-1.5">
                                <Label htmlFor="invite-phone">Teléfono</Label>
                                <Input id="invite-phone" name="phoneNumber" type="tel" placeholder="+54 9 11 1234-5678" required />
                            </div>
                        )}
                    </div>
                    <DialogFooter className="gap-2">
                        <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={isPending}>Cancelar</Button>
                        <Button type="submit" disabled={isPending}>{isPending ? "Enviando…" : "Enviar invitación"}</Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    )
}
