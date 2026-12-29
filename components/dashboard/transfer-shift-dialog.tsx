"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import type { Shift } from "@/lib/supabase/types"
import { getTransferCandidates, transferShift } from "@/lib/actions/transfer-shift"
import { DoctorCombobox } from "@/components/doctor-combobox"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { useLanguage } from "@/lib/i18n/language-provider"
import { intlLocales } from "@/lib/i18n/config"
import { getArgentinaTodayString } from "@/lib/utils/date-utils"
import { ArrowRightLeft } from "lucide-react"
import { toast } from "sonner"

export function TransferShiftDialog({ shift, disabled }: { shift: Shift; disabled?: boolean }) {
    const { t, locale } = useLanguage()
    const router = useRouter()
    const [isPending, startTransition] = useTransition()
    const [open, setOpen] = useState(false)
    const [confirming, setConfirming] = useState(false)
    const [doctors, setDoctors] = useState<{ id: string; full_name: string }[]>([])
    const [targetId, setTargetId] = useState("")
    const target = doctors.find((d) => d.id === targetId)

    if (shift.shift_date < getArgentinaTodayString()) return null

    const handleOpen = () => {
        setTargetId("")
        setConfirming(false)
        setOpen(true)
        startTransition(async () => setDoctors(await getTransferCandidates()))
    }

    const handleTransfer = () => {
        if (!target) return
        startTransition(async () => {
            const result = await transferShift(shift.id, target.id)
            if (result.error) {
                toast.error(`Error: ${result.error}`)
                return
            }
            toast.success(t("shift.toastTransferred", { name: target.full_name }))
            setOpen(false)
            router.refresh()
        })
    }

    const shiftSummary = `${new Date(shift.shift_date + "T00:00:00").toLocaleDateString(intlLocales[locale], { weekday: "long", day: "numeric", month: "long" })} · ${shift.shift_hours}`

    return (
        <>
            <Button type="button" variant="outline" onClick={handleOpen} disabled={disabled} className="h-11 flex-1 rounded-xl">
                <ArrowRightLeft className="h-4 w-4 mr-2" />
                {t("shift.transfer")}
            </Button>
            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>{confirming ? t("shift.transferConfirmTitle") : t("shift.transferTitle")}</DialogTitle>
                        <DialogDescription>
                            {confirming ? t("shift.transferConfirmDesc", { name: target?.full_name ?? "" }) : t("shift.transferDesc")}
                        </DialogDescription>
                    </DialogHeader>
                    <p className="rounded-xl bg-slate-50 p-3 text-sm font-semibold text-slate-800 first-letter:uppercase">{shiftSummary}</p>
                    {!confirming && (
                        <div className="space-y-2">
                            <Label htmlFor={`transfer-${shift.id}`}>{t("shift.transferTo")}</Label>
                            <DoctorCombobox id={`transfer-${shift.id}`} doctors={doctors} value={targetId} onChange={setTargetId} />
                        </div>
                    )}
                    <DialogFooter className="gap-2">
                        {confirming ? (
                            <>
                                <Button variant="outline" onClick={() => setConfirming(false)} disabled={isPending}>{t("shift.back")}</Button>
                                <Button onClick={handleTransfer} disabled={isPending}>
                                    {t("shift.transferConfirm", { name: target?.full_name ?? "" })}
                                </Button>
                            </>
                        ) : (
                            <>
                                <Button variant="outline" onClick={() => setOpen(false)}>{t("common.cancel")}</Button>
                                <Button onClick={() => setConfirming(true)} disabled={!target}>{t("shift.transferNext")}</Button>
                            </>
                        )}
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    )
}
