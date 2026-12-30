import type { Shift, Doctor } from "@/lib/supabase/types"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { SHIFT_TYPES } from "@/lib/constants/shift-types"
import { ARG_TIMEZONE } from "@/lib/utils/date-utils"
import { getDayType, getPresentismo, getShiftTurn } from "@/lib/utils/export-utils"
import { paidHours } from "@/lib/utils/liquidation"

const STATUS: Record<Shift["status"], { label: string; className: string }> = {
    new: { label: "Nueva", className: "bg-blue-100 text-blue-800 border-blue-200" },
    free: { label: "Libre", className: "bg-cyan-100 text-cyan-800 border-cyan-200" },
    confirmed: { label: "Confirmada", className: "bg-emerald-100 text-emerald-800 border-emerald-200" },
    rejected: { label: "Rechazada", className: "bg-red-100 text-red-800 border-red-200" },
    free_pending: { label: "Pendiente +12h", className: "bg-amber-100 text-amber-800 border-amber-200" },
}

const formatDate = (date: string) =>
    new Date(date + "T00:00:00").toLocaleDateString("es-AR", { weekday: "short", day: "2-digit", month: "2-digit", year: "numeric" })
const formatTime = (iso: string | null) =>
    iso ? new Date(iso).toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: ARG_TIMEZONE }) : "—"

export function HonorariosShiftsTable({ shifts, doctors }: { shifts: Shift[]; doctors: Doctor[] }) {
    const doctorNames = new Map(doctors.map((d) => [d.id, d.full_name]))

    return (
        <Table className="max-md:block">
            <TableHeader className="max-md:hidden">
                <TableRow>
                    <TableHead>Fecha</TableHead>
                    <TableHead>Médico</TableHead>
                    <TableHead>Guardia</TableHead>
                    <TableHead>Entrada</TableHead>
                    <TableHead>Salida</TableHead>
                    <TableHead className="text-right">Horas</TableHead>
                    <TableHead>Estado</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody className="max-md:block">
                {shifts.map((shift) => {
                    const presentismo = getPresentismo(shift)
                    return (
                        <TableRow key={shift.id} className="max-md:grid max-md:grid-cols-[1fr_1fr_auto] max-md:px-2 max-md:py-3">
                            <TableCell className="tabular-nums first-letter:uppercase max-md:order-3 max-md:col-span-3 max-md:py-0">{formatDate(shift.shift_date)}</TableCell>
                            <TableCell className="font-semibold text-slate-900 max-md:order-1 max-md:col-span-2 max-md:whitespace-normal max-md:py-1">
                                {(shift.doctor_id && doctorNames.get(shift.doctor_id)) || <span className="font-normal text-slate-500">Sin asignar</span>}
                            </TableCell>
                            <TableCell className="whitespace-normal md:max-w-xs max-md:order-4 max-md:col-span-3">
                                <p className="text-slate-900">{SHIFT_TYPES.find((st) => st.value === shift.shift_category)?.label ?? shift.shift_category}</p>
                                <p className="text-xs text-slate-500">{getShiftTurn(shift.shift_hours)} · {getDayType(shift.shift_date)}</p>
                                {shift.notes && <p className="text-xs text-slate-600"><strong>Admin:</strong> {shift.notes}</p>}
                                {shift.doctor_notes && <p className="text-xs text-amber-800"><strong>Médico:</strong> {shift.doctor_notes}</p>}
                            </TableCell>
                            <TableCell className="tabular-nums max-md:order-5 max-md:whitespace-normal">
                                <span className="block text-xs font-normal text-slate-500 md:hidden">Entrada</span>
                                {formatTime(shift.clock_in)}
                                {presentismo.startsWith("Tardanza") && <p className="text-xs font-medium text-red-700">{presentismo}</p>}
                            </TableCell>
                            <TableCell className="tabular-nums max-md:order-6"><span className="block text-xs font-normal text-slate-500 md:hidden">Salida</span>{formatTime(shift.clock_out)}</TableCell>
                            <TableCell className="text-right font-semibold tabular-nums max-md:order-7">
                                <span className="block text-xs font-normal text-slate-500 md:hidden">Horas</span>
                                {shift.clock_out ? paidHours(shift).toLocaleString("es-AR") : "—"}
                            </TableCell>
                            <TableCell className="max-md:order-2 max-md:py-1 max-md:text-right"><Badge className={STATUS[shift.status].className}>{STATUS[shift.status].label}</Badge></TableCell>
                        </TableRow>
                    )
                })}
            </TableBody>
        </Table>
    )
}
