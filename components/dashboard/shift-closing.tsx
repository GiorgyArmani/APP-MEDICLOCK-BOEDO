"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { addAdmission, closeShift, deleteAdmission, type ClosingShift } from "@/lib/actions/admissions"
import type { AdmissionOrigin } from "@/lib/supabase/types"
import { ConfirmButton } from "@/components/confirm-button"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { SHIFT_TYPES } from "@/lib/constants/shift-types"
import { useLanguage } from "@/lib/i18n/language-provider"
import { intlLocales } from "@/lib/i18n/config"
import { ARG_TIMEZONE } from "@/lib/utils/date-utils"
import { Lock, Plus, Trash2 } from "lucide-react"
import { toast } from "sonner"

export function ShiftClosing({ shifts, loadFailed }: { shifts: ClosingShift[]; loadFailed: boolean }) {
    const { t } = useLanguage()
    const pending = shifts.filter((s) => !s.closed_at)
    const closed = shifts.filter((s) => s.closed_at)

    if (loadFailed) {
        return <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{t("closing.loadError")}</p>
    }

    return (
        <Tabs defaultValue="pending">
            <TabsList className="grid w-full max-w-md grid-cols-2">
                <TabsTrigger value="pending">{t("closing.pending")} ({pending.length})</TabsTrigger>
                <TabsTrigger value="closed">{t("closing.closed")} ({closed.length})</TabsTrigger>
            </TabsList>
            <TabsContent value="pending" className="mt-4 space-y-4">
                {pending.length === 0 && <p className="py-8 text-center text-slate-500">{t("closing.emptyPending")}</p>}
                {pending.map((shift) => <ClosingCard key={shift.id} shift={shift} />)}
            </TabsContent>
            <TabsContent value="closed" className="mt-4 space-y-4">
                {closed.length === 0 && <p className="py-8 text-center text-slate-500">{t("closing.emptyClosed")}</p>}
                {closed.map((shift) => <ClosingCard key={shift.id} shift={shift} />)}
            </TabsContent>
        </Tabs>
    )
}

function ClosingCard({ shift }: { shift: ClosingShift }) {
    const { t, locale } = useLanguage()
    const router = useRouter()
    const [isPending, startTransition] = useTransition()
    const [patientName, setPatientName] = useState("")
    const [documentNumber, setDocumentNumber] = useState("")
    const [origin, setOrigin] = useState<AdmissionOrigin>("derivacion")

    const isOpen = !shift.closed_at
    const needsCheckout = !!shift.clock_in && !shift.clock_out
    const admissions = shift.shift_admissions
    const originLabel = { derivacion: t("closing.originDerivacion"), consultorio: t("closing.originConsultorio") }

    const run = (action: () => Promise<{ error?: string }>, successMessage: string, onSuccess?: () => void) =>
        startTransition(async () => {
            const result = await action()
            if (result.error) {
                toast.error(`Error: ${result.error}`)
                return
            }
            toast.success(successMessage)
            onSuccess?.()
            router.refresh()
        })

    const handleAdd = (e: React.FormEvent) => {
        e.preventDefault()
        run(() => addAdmission(shift.id, { patientName, documentNumber, origin }), t("closing.toastAdded"), () => {
            setPatientName("")
            setDocumentNumber("")
        })
    }

    const formatTime = (iso: string | null) =>
        iso ? new Date(iso).toLocaleTimeString(intlLocales[locale], { hour: "2-digit", minute: "2-digit", timeZone: ARG_TIMEZONE }) : "—"

    return (
        <Card className="py-0">
            <CardContent className="space-y-4 p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                        <h3 className="text-lg font-bold tracking-tight text-slate-900">
                            {SHIFT_TYPES.find((st) => st.value === shift.shift_category)?.label ?? shift.shift_category}
                        </h3>
                        <p className="text-sm text-slate-600 first-letter:uppercase">
                            {new Date(shift.shift_date + "T00:00:00").toLocaleDateString(intlLocales[locale], { weekday: "long", day: "numeric", month: "long" })}
                        </p>
                    </div>
                    <p className="text-sm tabular-nums text-slate-600">
                        {t("shift.entrada")} <strong className="text-slate-900">{formatTime(shift.clock_in)}</strong>
                        {" · "}
                        {t("shift.salida")} <strong className="text-slate-900">{formatTime(shift.clock_out)}</strong>
                    </p>
                </div>

                <div>
                    <h4 className="mb-2 text-sm font-semibold text-slate-700">{t("closing.admissions")} ({admissions.length})</h4>
                    {admissions.length === 0 ? (
                        <p className="text-sm text-slate-500">{t("closing.noAdmissions")}</p>
                    ) : (
                        <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                            {admissions.map((a) => (
                                <li key={a.id} className="flex items-center gap-3 px-3 py-2">
                                    <div className="min-w-0 flex-1 text-sm">
                                        <p className="truncate font-semibold text-slate-900">{a.patient_name}</p>
                                        <p className="tabular-nums text-slate-500">{a.document_number} · {originLabel[a.origin]}</p>
                                    </div>
                                    {isOpen && (
                                        <ConfirmButton
                                            title={t("closing.removeTitle")}
                                            description={t("closing.removeDesc", { name: a.patient_name })}
                                            confirmLabel={t("closing.remove")}
                                            onConfirm={() => run(() => deleteAdmission(shift.id, a.id), t("closing.toastRemoved"))}
                                            disabled={isPending}
                                            variant="ghost"
                                            size="icon"
                                            aria-label={`${t("closing.remove")}: ${a.patient_name}`}
                                        >
                                            <Trash2 className="h-4 w-4 text-red-600" aria-hidden />
                                        </ConfirmButton>
                                    )}
                                </li>
                            ))}
                        </ul>
                    )}
                </div>

                {isOpen && (
                    <>
                        <form onSubmit={handleAdd} className="grid gap-3 rounded-xl bg-slate-50 p-3 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_auto] lg:items-end">
                            <div className="space-y-1.5">
                                <Label htmlFor={`patient-${shift.id}`}>{t("closing.patient")}</Label>
                                <Input id={`patient-${shift.id}`} value={patientName} onChange={(e) => setPatientName(e.target.value)} required maxLength={120} autoComplete="off" className="bg-white" />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor={`document-${shift.id}`}>{t("closing.document")}</Label>
                                <Input id={`document-${shift.id}`} value={documentNumber} onChange={(e) => setDocumentNumber(e.target.value)} required autoComplete="off" className="bg-white" />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor={`origin-${shift.id}`}>{t("closing.origin")}</Label>
                                <Select value={origin} onValueChange={(v) => setOrigin(v as AdmissionOrigin)}>
                                    <SelectTrigger id={`origin-${shift.id}`} className="h-9 w-full bg-white"><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="derivacion">{originLabel.derivacion}</SelectItem>
                                        <SelectItem value="consultorio">{originLabel.consultorio}</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                            <Button type="submit" variant="outline" disabled={isPending} className="self-end bg-white">
                                <Plus className="h-4 w-4" aria-hidden />
                                {t("closing.add")}
                            </Button>
                        </form>

                        <div className="flex flex-wrap items-center justify-end gap-3">
                            {needsCheckout && <p className="text-sm text-amber-700">{t("closing.needsCheckout")}</p>}
                            <ConfirmButton
                                title={t("closing.closeTitle")}
                                description={t("closing.closeDesc", { count: admissions.length })}
                                confirmLabel={t("closing.close")}
                                onConfirm={() => run(() => closeShift(shift.id), t("closing.toastClosed"))}
                                disabled={isPending || needsCheckout}
                                className="h-11 rounded-xl"
                            >
                                <Lock className="h-4 w-4" aria-hidden />
                                {t("closing.close")}
                            </ConfirmButton>
                        </div>
                    </>
                )}
            </CardContent>
        </Card>
    )
}
