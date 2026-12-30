"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { saveLiquidation, type LiquidationData } from "@/lib/actions/liquidation"
import type { Doctor } from "@/lib/supabase/types"
import { ConfirmButton } from "@/components/confirm-button"
import { AdmissionDialog } from "@/components/honorarios/admission-dialog"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { SHIFT_TYPES } from "@/lib/constants/shift-types"
import { ARG_TIMEZONE } from "@/lib/utils/date-utils"
import { ADMISSION_ORIGIN_LABELS, generateLiquidationPDF, getPresentismo } from "@/lib/utils/export-utils"
import {
    ADMISSION_KEY,
    calculateLiquidation,
    formatDateOnly as formatDate,
    formatMoney,
    HOLIDAY_KEY,
    holidayAmount,
    hoursAmount,
    leftEarly,
    LIQUIDATION_MODE_LABELS,
    losesFirstHour,
    paidHours,
    paysSameThing,
    scheduledHours,
    summarizeHours,
    workedHours,
    type LiquidationMode,
} from "@/lib/utils/liquidation"
import { AlertTriangle, Download, Plus, Trash2 } from "lucide-react"
import { toast } from "sonner"

const formatTime = (iso: string | null) =>
    iso ? new Date(iso).toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: ARG_TIMEZONE }) : "—"
const shiftLabel = (category: string) => SHIFT_TYPES.find((st) => st.value === category)?.label ?? category

interface LiquidationFormProps {
    doctor: Doctor
    from: string
    to: string
    data: LiquidationData
}

export function LiquidationForm({ doctor, from, to, data }: LiquidationFormProps) {
    const { shifts, admissions, values, previous } = data
    const router = useRouter()
    const [isPending, startTransition] = useTransition()
    const [mode, setMode] = useState<LiquidationMode>("both")
    // Inputs stay as text so they can be empty while typing
    const generalValue = (key: string) => values.find((v) => v.key === key)?.value?.toString() ?? ""
    const [admissionRate, setAdmissionRate] = useState(generalValue(ADMISSION_KEY))
    const [editedHours, setEditedHours] = useState<Record<string, string>>({})
    const [reasons, setReasons] = useState<Record<string, string>>({})
    const [editedRates, setEditedRates] = useState<Record<string, string>>({})
    // Surcharge of the shifts marked as holiday
    const [holidays, setHolidays] = useState<Record<string, string | undefined>>({})
    const [extras, setExtras] = useState<{ concept: string; amount: string }[]>([])

    const withHours = mode !== "admissions"
    const withAdmissions = mode !== "hours"

    const rows = shifts.map((shift) => {
        const worked = workedHours(shift.clock_in, shift.clock_out)
        const scheduled = scheduledHours(shift.shift_hours)
        const calculated = paidHours(shift)
        const value = editedHours[shift.id] ?? String(calculated)
        const warnings = [
            !shift.clock_in ? "Sin entrada" : !shift.clock_out ? "Sin salida" : null,
            scheduled !== null && worked > scheduled + 1 ? "Salida tardía: no suma horas" : null,
            losesFirstHour(shift) ? "Más de 35 min tarde: se descuenta la hora" : null,
            shift.emergency_assigned_at ? `Asignada por emergencia a las ${formatTime(shift.emergency_assigned_at)}` : null,
            leftEarly(shift) ? "Salió antes: solo horas completas" : null,
        ].filter(Boolean)
        const rateValue = editedRates[shift.id] ?? generalValue(shift.shift_category)
        const holiday = holidays[shift.id]
        return {
            shift,
            label: shiftLabel(shift.shift_category),
            value,
            hours: Number(value),
            edited: Number(value) !== calculated,
            rateValue,
            rate: Number(rateValue),
            holiday,
            holidayPercent: Number(holiday ?? 0),
            warnings,
        }
    })
    const openShifts = shifts.filter((s) => !s.closed_at).length
    // A missing mark pays 0 hours, and a note may explain what really happened
    const toReview = rows.filter((r) => !r.edited && (!r.shift.clock_in || !r.shift.clock_out || r.shift.doctor_notes))

    const parsedExtras = extras.map((e) => ({ concept: e.concept.trim(), amount: Number(e.amount) }))
    const result = calculateLiquidation({
        mode,
        shifts: rows,
        admissionCount: admissions.length,
        admissionRate: Number(admissionRate),
        extras: parsedExtras,
    })

    // Past periods should be paid with the values of that moment, not with the ones after a raise
    const valuesChangedLater = values.some((v) => new Date(v.updated_at).toLocaleDateString("en-CA", { timeZone: ARG_TIMEZONE }) > to)

    const shiftOptions = shifts.map((s) => ({ id: s.id, label: `${formatDate(s.shift_date)} · ${shiftLabel(s.shift_category)}` }))

    const repeated = previous.filter((p) => paysSameThing(p.mode, mode))

    const handleSave = () =>
        startTransition(async () => {
            const saved = await saveLiquidation({
                doctorId: doctor.id,
                from,
                to,
                mode,
                admissionRate: Number(admissionRate),
                // An empty input is NaN, not 0, so the server rejects it
                hours: Object.fromEntries(rows.map((r) => [r.shift.id, {
                    hours: r.value === "" ? NaN : r.hours,
                    rate: r.rate,
                    holidayPercent: r.holiday === "" ? NaN : r.holidayPercent,
                    reason: reasons[r.shift.id] ?? "",
                }])),
                extras: parsedExtras,
                expectedTotal: result.total,
                allowRepeated: repeated.length > 0,
            })
            if ("error" in saved) {
                toast.error(saved.error)
                return
            }
            toast.success("Liquidación guardada")
            router.refresh()
            try {
                await generateLiquidationPDF(saved.detail, saved.createdAt)
            } catch (error) {
                console.error("Error generating liquidation PDF:", error)
                toast.error("Se guardó, pero falló el PDF. Descárgalo desde el Historial.")
            }
        })

    const updateExtra = (index: number, change: Partial<{ concept: string; amount: string }>) =>
        setExtras(extras.map((e, i) => (i === index ? { ...e, ...change } : e)))

    return (
        <div className="grid items-start gap-6 xl:grid-cols-[1fr_340px]">
            <div className="min-w-0 space-y-6">
                <Tabs value={mode} onValueChange={(v) => setMode(v as LiquidationMode)}>
                    <TabsList className="grid w-full max-w-lg grid-cols-3">
                        <TabsTrigger value="both">Ambas</TabsTrigger>
                        <TabsTrigger value="hours">Horas</TabsTrigger>
                        <TabsTrigger value="admissions">Internaciones</TabsTrigger>
                    </TabsList>
                </Tabs>

                {repeated.length > 0 && (
                    <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                        <p className="font-semibold">Este período ya tiene una liquidación</p>
                        <ul className="mt-1">
                            {repeated.map((p) => (
                                <li key={p.id}>
                                    {formatDate(p.period_from)} – {formatDate(p.period_to)} · {LIQUIDATION_MODE_LABELS[p.mode]} · {formatMoney(p.total)} · {p.created_by_name}
                                </li>
                            ))}
                        </ul>
                        <Link href={`/honorarios/history?from=${from}&to=${to}`} className="mt-1 inline-block font-semibold underline">Ver en el historial</Link>
                    </div>
                )}

                {openShifts > 0 && (
                    <p className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                        {openShifts === 1 ? "1 guardia sin cerrar" : `${openShifts} guardias sin cerrar`}: el médico todavía puede cambiar sus internaciones.
                    </p>
                )}

                {withHours && toReview.length > 0 && (
                    <p className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                        <span>
                            <strong>Revisa las horas de {toReview.length === 1 ? "1 guardia" : `${toReview.length} guardias`}:</strong> falta la entrada o la salida, o el médico dejó una nota ({toReview.map((r) => formatDate(r.shift.shift_date)).join(", ")}).
                        </span>
                    </p>
                )}

                {valuesChangedLater && (
                    <p className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                        Los valores generales se cambiaron después de este período. Si hubo un aumento, revisa los valores antes de guardar.
                    </p>
                )}

                {withHours && (
                    <Card>
                        <CardHeader>
                            <CardTitle>Horas cumplidas</CardTitle>
                            <CardDescription>Se pagan horas completas del turno, sin extras. Con más de 35 minutos de tardanza no se paga la hora en que llegó tarde. Puedes cambiar las horas (con un motivo) y el valor de cada guardia, y marcar las que fueron en feriado.</CardDescription>
                        </CardHeader>
                        <CardContent>
                            {rows.length === 0 ? (
                                <p className="py-6 text-center text-slate-500">No hay guardias confirmadas en este período</p>
                            ) : (
                                <Table className="max-md:block">
                                    <TableHeader className="max-md:hidden">
                                        <TableRow>
                                            <TableHead>Fecha</TableHead>
                                            <TableHead>Guardia</TableHead>
                                            <TableHead className="text-right">Horas</TableHead>
                                            <TableHead className="text-right">Valor hora</TableHead>
                                            <TableHead>Feriado</TableHead>
                                            <TableHead className="text-right">Importe</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody className="max-md:block">
                                        {rows.map((row) => {
                                            const { shift, label, value, rateValue, holiday, warnings } = row
                                            const presentismo = getPresentismo(shift)
                                            const name = `${formatDate(shift.shift_date)}, ${label}`
                                            const notes = [...warnings, ...(presentismo.startsWith("Tardanza") ? [presentismo] : [])]
                                            return (
                                                <TableRow key={shift.id} className="max-md:grid max-md:grid-cols-2 max-md:py-3">
                                                    <TableCell className="tabular-nums max-md:row-start-1">
                                                        <p>{formatDate(shift.shift_date)}</p>
                                                        <p className="text-xs text-slate-500">{formatTime(shift.clock_in)} – {formatTime(shift.clock_out)}</p>
                                                    </TableCell>
                                                    <TableCell className="whitespace-normal max-md:col-span-2">
                                                        <p className="font-medium text-slate-900">{label}</p>
                                                        {notes.length > 0 && <p className="text-xs font-medium text-amber-700">{notes.join(" · ")}</p>}
                                                        {shift.doctor_notes && <p className="text-xs text-slate-700"><strong>Nota del médico:</strong> {shift.doctor_notes}</p>}
                                                        {row.edited && (
                                                            <Input
                                                                aria-label={`Motivo del cambio de horas del ${name}`}
                                                                placeholder="Motivo del cambio"
                                                                maxLength={200}
                                                                className="mt-1.5 h-8 min-w-0"
                                                                value={reasons[shift.id] ?? ""}
                                                                onChange={(e) => setReasons({ ...reasons, [shift.id]: e.target.value })}
                                                            />
                                                        )}
                                                    </TableCell>
                                                    <TableCell className="text-right max-md:text-left">
                                                        <span className="block text-xs text-slate-500 md:hidden">Horas</span>
                                                        <Input
                                                            type="number"
                                                            min="0"
                                                            step="0.01"
                                                            inputMode="decimal"
                                                            aria-label={`Horas del ${name}`}
                                                            className="ml-auto w-16 max-md:mt-1 max-md:w-full px-2 text-right tabular-nums [&::-webkit-inner-spin-button]:appearance-none"
                                                            value={value}
                                                            onChange={(e) => setEditedHours({ ...editedHours, [shift.id]: e.target.value })}
                                                        />
                                                    </TableCell>
                                                    <TableCell className="text-right max-md:text-left">
                                                        <span className="block text-xs text-slate-500 md:hidden">Valor hora ($)</span>
                                                        <Input
                                                            type="number"
                                                            min="0"
                                                            step="0.01"
                                                            inputMode="decimal"
                                                            aria-label={`Valor hora del ${name}`}
                                                            placeholder="Falta"
                                                            className="ml-auto w-24 max-md:mt-1 max-md:w-full px-2 text-right tabular-nums"
                                                            value={rateValue}
                                                            onChange={(e) => setEditedRates({ ...editedRates, [shift.id]: e.target.value })}
                                                        />
                                                    </TableCell>
                                                    <TableCell className="max-md:col-span-2 max-md:py-0">
                                                        <div className="flex h-9 items-center gap-1.5 max-md:h-12">
                                                            <label className="flex items-center gap-2 max-md:min-h-11 max-md:pr-3">
                                                                <Checkbox
                                                                    aria-label={`Feriado: ${name}`}
                                                                    checked={holiday !== undefined}
                                                                    onCheckedChange={(checked) => setHolidays({ ...holidays, [shift.id]: checked ? generalValue(HOLIDAY_KEY) : undefined })}
                                                                />
                                                                <span className="md:hidden">Feriado</span>
                                                            </label>
                                                            {holiday !== undefined && (
                                                                <>
                                                                    <Input
                                                                        type="number"
                                                                        min="0"
                                                                        step="0.01"
                                                                        inputMode="decimal"
                                                                        aria-label={`Porcentaje de feriado: ${name}`}
                                                                        className="w-14 max-md:w-20 px-2 text-right tabular-nums [&::-webkit-inner-spin-button]:appearance-none"
                                                                        value={holiday}
                                                                        onChange={(e) => setHolidays({ ...holidays, [shift.id]: e.target.value })}
                                                                    />
                                                                    %
                                                                </>
                                                            )}
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className="text-right font-medium tabular-nums max-md:col-start-2 max-md:row-start-1 max-md:text-base max-md:font-bold">{formatMoney(hoursAmount(row) + holidayAmount(row))}</TableCell>
                                                </TableRow>
                                            )
                                        })}
                                    </TableBody>
                                </Table>
                            )}
                        </CardContent>
                    </Card>
                )}

                {withAdmissions && (
                    <Card>
                        <CardHeader>
                            <CardTitle>Internaciones ({admissions.length})</CardTitle>
                            <CardDescription>Las registra el médico al cerrar cada guardia. Puedes corregirlas o agregar las que falten: queda registrado quién hizo el cambio.</CardDescription>
                        </CardHeader>
                        <CardContent>
                            {admissions.length === 0 ? (
                                <p className="py-6 text-center text-slate-500">No hay internaciones registradas en este período</p>
                            ) : (
                                <Table className="max-md:block">
                                    <TableHeader className="max-md:hidden">
                                        <TableRow>
                                            <TableHead>Fecha</TableHead>
                                            <TableHead>Paciente</TableHead>
                                            <TableHead>Documento</TableHead>
                                            <TableHead>Origen</TableHead>
                                            <TableHead><span className="sr-only">Acciones</span></TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody className="max-md:block">
                                        {admissions.map((a) => (
                                            <TableRow key={a.id} className="max-md:relative max-md:block max-md:py-2 max-md:pr-14">
                                                <TableCell className="tabular-nums max-md:block max-md:py-0.5">{formatDate(a.shifts.shift_date)}</TableCell>
                                                <TableCell className="font-medium text-slate-900 max-md:block max-md:whitespace-normal max-md:py-0.5">{a.patient_name}</TableCell>
                                                <TableCell className="tabular-nums max-md:block max-md:py-0.5"><span className="text-slate-500 md:hidden">Documento </span>{a.document_number}</TableCell>
                                                <TableCell className="max-md:block max-md:py-0.5">{ADMISSION_ORIGIN_LABELS[a.origin]}</TableCell>
                                                <TableCell className="text-right max-md:absolute max-md:right-0 max-md:top-1">
                                                    <AdmissionDialog shifts={shiftOptions} admission={a} />
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            )}
                            {shifts.length > 0 && <div className="mt-4"><AdmissionDialog shifts={shiftOptions} /></div>}
                        </CardContent>
                    </Card>
                )}

                <Card>
                    <CardHeader>
                        <CardTitle>Adicionales y descuentos</CardTitle>
                        <CardDescription>Agrega cualquier otro concepto. Usa un monto negativo para descontar.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-3">
                        {extras.map((extra, i) => (
                            <div key={i} className="flex gap-2">
                                <Input aria-label={`Concepto ${i + 1}`} placeholder="Concepto" value={extra.concept} onChange={(e) => updateExtra(i, { concept: e.target.value })} />
                                <Input aria-label={`Monto ${i + 1}`} placeholder="Monto" type="number" step="0.01" className="w-28 shrink-0 text-right tabular-nums sm:w-36" value={extra.amount} onChange={(e) => updateExtra(i, { amount: e.target.value })} />
                                <Button type="button" variant="ghost" size="icon" aria-label={`Quitar concepto ${i + 1}`} onClick={() => setExtras(extras.filter((_, j) => j !== i))}>
                                    <Trash2 className="h-4 w-4 text-red-600" aria-hidden />
                                </Button>
                            </div>
                        ))}
                        <Button type="button" variant="outline" size="sm" onClick={() => setExtras([...extras, { concept: "", amount: "" }])}>
                            <Plus className="h-4 w-4" aria-hidden />
                            Agregar concepto
                        </Button>
                    </CardContent>
                </Card>
            </div>

            <Card className="xl:sticky xl:top-20">
                <CardHeader>
                    <CardTitle>{doctor.full_name}</CardTitle>
                    <CardDescription>{formatDate(from)} – {formatDate(to)}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    {withHours && (
                        <p className="text-sm text-slate-600">
                            Cada guardia usa el valor de su turno y sector. <Link href="/honorarios/values" className="font-semibold text-primary underline">Ver valores</Link>
                        </p>
                    )}
                    {withAdmissions && (
                        <div className="space-y-1.5">
                            <Label htmlFor="rate-admission">Valor por internación ($)</Label>
                            <Input id="rate-admission" type="number" min="0" step="0.01" inputMode="decimal" className="tabular-nums" value={admissionRate} onChange={(e) => setAdmissionRate(e.target.value)} />
                        </div>
                    )}
                    <dl className="space-y-2 border-t border-slate-200 pt-4 text-sm">
                        {withHours && summarizeHours(rows).map((l) => (
                            <div key={`${l.concept}-${l.rate}`} className="flex justify-between gap-3">
                                <dt className="text-slate-600">
                                    {l.concept}
                                    {l.rate !== null && <span className="block text-xs">{l.hours.toLocaleString("es-AR")} h × {formatMoney(l.rate)}</span>}
                                </dt>
                                <dd className="font-semibold tabular-nums">{formatMoney(l.amount)}</dd>
                            </div>
                        ))}
                        {withAdmissions && (
                            <div className="flex justify-between gap-3">
                                <dt className="text-slate-600">{result.admissionCount} {result.admissionCount === 1 ? "internación" : "internaciones"}</dt>
                                <dd className="font-semibold tabular-nums">{formatMoney(result.admissionsAmount)}</dd>
                            </div>
                        )}
                        {extras.length > 0 && (
                            <div className="flex justify-between gap-3">
                                <dt className="text-slate-600">Adicionales y descuentos</dt>
                                <dd className="font-semibold tabular-nums">{formatMoney(result.extrasAmount)}</dd>
                            </div>
                        )}
                        <div className="flex items-baseline justify-between gap-3 border-t border-slate-200 pt-3">
                            <dt className="font-semibold text-slate-900">Total</dt>
                            <dd className="text-2xl font-extrabold tracking-tight tabular-nums text-slate-900">{formatMoney(result.total)}</dd>
                        </div>
                    </dl>

                    <ConfirmButton
                        title={repeated.length > 0 ? "¿Liquidar de nuevo este período?" : "¿Guardar esta liquidación?"}
                        description={`${doctor.full_name} · ${formatDate(from)} – ${formatDate(to)} · ${formatMoney(result.total)}.${repeated.length > 0 ? " Ya existe otra liquidación con días de este período: podrías pagar dos veces lo mismo." : ""}`}
                        confirmLabel={repeated.length > 0 ? "Liquidar igual" : "Guardar"}
                        onConfirm={handleSave}
                        disabled={isPending}
                        variant={repeated.length > 0 ? "destructive" : "default"}
                        className="h-11 w-full rounded-xl"
                    >
                        <Download className="h-4 w-4" aria-hidden />
                        {isPending ? "Guardando…" : "Guardar y descargar PDF"}
                    </ConfirmButton>
                </CardContent>
            </Card>
        </div>
    )
}
