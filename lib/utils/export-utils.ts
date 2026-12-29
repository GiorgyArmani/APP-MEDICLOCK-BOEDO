import type { AdmissionOrigin, Shift, Doctor } from "@/lib/supabase/types"
import { expectedArrival, formatMoney, holidayAmount, hoursAmount, paidHours, summarizeHours, type calculateLiquidation, type ExtraItem, type LiquidationMode, type PaidHours } from "./liquidation"
import { parseShiftDateTime, parseUTCDate, ARG_TIMEZONE } from "./date-utils"

export interface ShiftExportData {
    doctorName: string
    shiftDate: string
    shiftTurn: string    // "Día" | "Noche"
    dayType: string      // "Semana" | "Fin de Semana"
    shiftArea: string
    shiftCategory: string
    shiftHours: string
    clockIn: string
    clockOut: string
    presentismo: string  // "A tiempo", "Tardanza", "Tardanza Severa", "-"
    status: string
    adminNotes: string
    doctorNotes: string
}

/**
 * Calculates presentismo (tardiness) based on clock_in time.
 */
export function getPresentismo(shift: Shift): string {
    if (!shift.clock_in) return "-"
    if (!shift.shift_hours || shift.shift_hours === "variable") return "A tiempo"

    const startHourStr = shift.shift_hours.split('-')[0]
    const startHour = parseInt(startHourStr, 10)

    if (isNaN(startHour)) return "A tiempo"

    const clockInTime = parseUTCDate(shift.clock_in)
    
    const diffMinutes = (clockInTime.getTime() - expectedArrival(shift)) / (1000 * 60)

    if (diffMinutes <= 15) return "A tiempo"
    if (diffMinutes > 15 && diffMinutes < 30) return "Tardanza"
    if (diffMinutes >= 30) return "Tardanza Severa"
    
    return "-"
}

/**
 * Derives the shift turn (Día / Noche) from the shift_hours field.
 * Night shifts start at 20:00 (hours string starts with "20").
 */
export function getShiftTurn(hours: string): string {
    const trimmed = hours.trim().toLowerCase()
    if (trimmed.startsWith("20") || trimmed === "20-8" || trimmed === "20-08") {
        return "Noche"
    }
    return "Día"
}

/**
 * Derives whether a shift falls on a weekday or weekend from the shift_date string.
 */
export function getDayType(dateStr: string): string {
    const date = parseShiftDateTime(dateStr)
    const day = date.getDay() // 0 = Sunday, 6 = Saturday
    return day === 0 || day === 6 ? "Fin de Semana" : "Semana"
}

/**
 * Formats shift data for export
 */
export function formatShiftDataForExport(shifts: Shift[], doctors: Doctor[]): ShiftExportData[] {
    return shifts.map((shift) => {
        const doctor = shift.doctor_id ? doctors.find((d) => d.id === shift.doctor_id) : null

        return {
            doctorName: doctor?.full_name || "Sin asignar",
            shiftDate: formatDateForExport(shift.shift_date),
            shiftTurn: getShiftTurn(shift.shift_hours),
            dayType: getDayType(shift.shift_date),
            shiftArea: formatArea(shift.shift_area),
            shiftCategory: shift.shift_category,
            shiftHours: shift.shift_hours,
            clockIn: shift.clock_in ? formatTimeForExport(shift.clock_in) : "-",
            clockOut: shift.clock_out ? formatTimeForExport(shift.clock_out) : "-",
            presentismo: getPresentismo(shift),
            status: formatStatus(shift.status),
            adminNotes: shift.notes || "-",
            doctorNotes: shift.doctor_notes || "-",
        }
    })
}

/**
 * Generates CSV content from shift data
 */
export function generateCSV(data: ShiftExportData[]): string {
    const headers = [
        "Médico",
        "Fecha",
        "Turno",
        "Tipo de Día",
        "Área",
        "Categoría",
        "Horario",
        "Entrada",
        "Salida",
        "Presentismo",
        "Estado",
        "Notas Admin",
        "Notas Médico",
    ]

    const rows = data.map((row) => [
        row.doctorName,
        row.shiftDate,
        row.shiftTurn,
        row.dayType,
        row.shiftArea,
        row.shiftCategory,
        row.shiftHours,
        row.clockIn,
        row.clockOut,
        row.presentismo,
        row.status,
        row.adminNotes,
        row.doctorNotes,
    ])

    const csvContent = [
        headers.join(","),
        ...rows.map((row) => row.map((cell) => `"${cell}"`).join(",")),
    ].join("\n")

    return csvContent
}

/**
 * Downloads CSV file
 */
export function downloadCSV(csvContent: string, filename: string) {
    // Add UTF-8 BOM to ensure proper encoding recognition by Excel
    const BOM = "\uFEFF"
    const csvWithBOM = BOM + csvContent

    const blob = new Blob([csvWithBOM], { type: "text/csv;charset=utf-8;" })
    const link = document.createElement("a")
    const url = URL.createObjectURL(blob)

    link.setAttribute("href", url)
    link.setAttribute("download", filename)
    link.style.visibility = "hidden"

    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)

    // Clean up the URL object
    URL.revokeObjectURL(url)
}

/**
 * Generates a monthly summary report by doctor
 */
export interface DoctorMonthlySummary {
    doctorName: string
    totalShifts: number
    confirmedShifts: number
    dayShifts: number
    nightShifts: number
    weekendShifts: number
    totalHours: number
    tardanzas: number
    tardanzasSeveras: number
    shifts: ShiftExportData[]
}

export function generateMonthlySummary(
    shifts: Shift[],
    doctors: Doctor[]
): DoctorMonthlySummary[] {
    const doctorMap = new Map<string, DoctorMonthlySummary>()

    shifts.forEach((shift) => {
        if (!shift.doctor_id) return

        const doctor = doctors.find((d) => d.id === shift.doctor_id)
        if (!doctor) return

        if (!doctorMap.has(shift.doctor_id)) {
            doctorMap.set(shift.doctor_id, {
                doctorName: doctor.full_name,
                totalShifts: 0,
                confirmedShifts: 0,
                dayShifts: 0,
                nightShifts: 0,
                weekendShifts: 0,
                totalHours: 0,
                tardanzas: 0,
                tardanzasSeveras: 0,
                shifts: [],
            })
        }

        const summary = doctorMap.get(shift.doctor_id)!
        summary.totalShifts++

        if (shift.status === "confirmed") {
            summary.confirmedShifts++
        }

        const turn = getShiftTurn(shift.shift_hours)
        if (turn === "Noche") summary.nightShifts++
        else summary.dayShifts++

        const dayType = getDayType(shift.shift_date)
        if (dayType === "Fin de Semana") summary.weekendShifts++

        const presentismo = getPresentismo(shift)
        if (presentismo === "Tardanza") summary.tardanzas++
        if (presentismo === "Tardanza Severa") summary.tardanzasSeveras++

        // Same hours as the liquidation
        summary.totalHours += paidHours(shift)

        summary.shifts.push({
            doctorName: doctor.full_name,
            shiftDate: formatDateForExport(shift.shift_date),
            shiftTurn: turn,
            dayType: dayType,
            shiftArea: formatArea(shift.shift_area),
            shiftCategory: shift.shift_category,
            shiftHours: shift.shift_hours,
            clockIn: shift.clock_in ? formatTimeForExport(shift.clock_in) : "-",
            clockOut: shift.clock_out ? formatTimeForExport(shift.clock_out) : "-",
            presentismo: presentismo,
            status: formatStatus(shift.status),
            adminNotes: shift.notes || "-",
            doctorNotes: shift.doctor_notes || "-",
        })
    })

    return Array.from(doctorMap.values()).sort((a, b) =>
        a.doctorName.localeCompare(b.doctorName)
    )
}

/**
 * Generates CSV for monthly summary
 */
export function generateMonthlySummaryCSV(summaries: DoctorMonthlySummary[]): string {
    const headers = [
        "Médico",
        "Total Guardias",
        "Guardias Confirmadas",
        "Turno Día",
        "Turno Noche",
        "Fin de Semana",
        "Horas Totales",
        "Tardanzas",
        "Tard. Severas",
    ]

    const rows = summaries.map((summary) => [
        summary.doctorName,
        summary.totalShifts.toString(),
        summary.confirmedShifts.toString(),
        summary.dayShifts.toString(),
        summary.nightShifts.toString(),
        summary.weekendShifts.toString(),
        summary.totalHours.toFixed(2),
        summary.tardanzas.toString(),
        summary.tardanzasSeveras.toString(),
    ])

    const csvContent = [
        headers.join(","),
        ...rows.map((row) => row.map((cell) => `"${cell}"`).join(",")),
    ].join("\n")

    return csvContent
}

/**
 * Generates PDF for detailed shift report using jspdf
 */
export async function generatePDF(data: ShiftExportData[], title: string, logoBase64?: string, period?: string) {
    const { jsPDF } = await import("jspdf")
    const autoTable = (await import("jspdf-autotable")).default

    const doc = new jsPDF({ orientation: "landscape" })

    // Add Logo if provided
    if (logoBase64) {
        try {
            doc.addImage(logoBase64, "PNG", 240, 10, 35, 12)
        } catch (e) {
            console.error("Error adding logo to PDF:", e)
        }
    }

    // Title
    doc.setFontSize(20)
    doc.setTextColor(30, 41, 59) // slate-800
    doc.text(title, 14, 22)

    // Subheader: generation date + optional period
    doc.setFontSize(10)
    doc.setTextColor(100, 116, 139) // slate-500
    const generationDate = new Date().toLocaleDateString("es-AR", { timeZone: ARG_TIMEZONE })
    const subheader = period
        ? `Fecha de generación: ${generationDate}  ·  Período: ${period}`
        : `Fecha de generación: ${generationDate}`
    doc.text(subheader, 14, 30)

    // Summary stats
    const totalShifts = data.length
    const dayShifts = data.filter(r => r.shiftTurn === "Día").length
    const nightShifts = data.filter(r => r.shiftTurn === "Noche").length
    const tardanzas = data.filter(r => r.presentismo === "Tardanza").length
    const tardanzasSeveras = data.filter(r => r.presentismo === "Tardanza Severa").length

    doc.setFontSize(9)
    doc.setTextColor(51, 65, 85) // slate-700
    doc.text(
        `Total: ${totalShifts} guardias  ·  Día: ${dayShifts}  ·  Noche: ${nightShifts}  ·  Tardanzas: ${tardanzas}  ·  Severas: ${tardanzasSeveras}`,
        14,
        37
    )

    // Table
    autoTable(doc, {
        startY: 44,
        head: [["Médico", "Fecha", "Turno", "Día", "Área", "Horario", "Entrada", "Salida", "Presentismo", "Estado"]],
        body: data.map(r => [
            r.doctorName,
            r.shiftDate,
            r.shiftTurn,
            r.dayType === "Fin de Semana" ? "Finde" : "Sem",
            r.shiftArea,
            r.shiftHours,
            r.clockIn,
            r.clockOut,
            r.presentismo,
            r.status
        ]),
        styles: { fontSize: 7, cellPadding: 2 },
        headStyles: { fillColor: [59, 130, 246], textColor: 255 }, // blue-500
        alternateRowStyles: { fillColor: [248, 250, 252] }, // slate-50
        columnStyles: {
            2: { cellWidth: 16 }, // Turno
            3: { cellWidth: 16 }, // Día
            4: { cellWidth: 22 }, // Área
            8: { cellWidth: 24 }, // Presentismo
        },
        didParseCell: (hookData) => {
            // Color the Presentismo cell (column index 8) by severity
            if (hookData.section === "body" && hookData.column.index === 8) {
                const value = String(hookData.cell.raw)
                if (value === "Tardanza") {
                    hookData.cell.styles.fillColor = [254, 215, 170] // amber-200
                    hookData.cell.styles.textColor = [180, 83, 9]    // amber-700
                    hookData.cell.styles.fontStyle = "bold"
                } else if (value === "Tardanza Severa") {
                    hookData.cell.styles.fillColor = [254, 202, 202] // red-200
                    hookData.cell.styles.textColor = [185, 28, 28]   // red-700
                    hookData.cell.styles.fontStyle = "bold"
                }
            }
        }
    })

    // Page numbers (added after table render so total page count is final)
    const pageCount = doc.getNumberOfPages()
    for (let i = 1; i <= pageCount; i++) {
        doc.setPage(i)
        doc.setFontSize(8)
        doc.setTextColor(100, 116, 139)
        const pageWidth = doc.internal.pageSize.getWidth()
        const pageHeight = doc.internal.pageSize.getHeight()
        doc.text(`Página ${i} de ${pageCount}`, pageWidth - 14, pageHeight - 8, { align: "right" })
    }

    doc.save(`${title.replace(/\s+/g, "_")}.pdf`)
}

/**
 * Generates PDF for monthly summary using jspdf
 */
export async function generateMonthlySummaryPDF(summaries: DoctorMonthlySummary[], title: string, logoBase64?: string, period?: string) {
    const { jsPDF } = await import("jspdf")
    const autoTable = (await import("jspdf-autotable")).default

    const doc = new jsPDF()

    // Add Logo if provided
    if (logoBase64) {
        try {
            doc.addImage(logoBase64, "PNG", 160, 10, 35, 12)
        } catch (e) {
            console.error("Error adding logo to PDF:", e)
        }
    }

    // Title
    doc.setFontSize(22)
    doc.setTextColor(30, 41, 59)
    doc.text(title, 14, 22)

    // Subheader: generation date + optional period
    doc.setFontSize(10)
    doc.setTextColor(100, 116, 139)
    const generationDate = new Date().toLocaleDateString("es-AR", { timeZone: ARG_TIMEZONE })
    const subheader = period
        ? `Fecha de generación: ${generationDate}  ·  Período: ${period}`
        : `Fecha de generación: ${generationDate}`
    doc.text(subheader, 14, 30)

    // Totals row across all doctors
    const totalsRow = [
        "TOTAL",
        summaries.reduce((s, x) => s + x.totalShifts, 0).toString(),
        summaries.reduce((s, x) => s + x.confirmedShifts, 0).toString(),
        summaries.reduce((s, x) => s + x.dayShifts, 0).toString(),
        summaries.reduce((s, x) => s + x.nightShifts, 0).toString(),
        summaries.reduce((s, x) => s + x.weekendShifts, 0).toString(),
        summaries.reduce((s, x) => s + x.totalHours, 0).toFixed(2),
        summaries.reduce((s, x) => s + x.tardanzas, 0).toString(),
        summaries.reduce((s, x) => s + x.tardanzasSeveras, 0).toString(),
    ]

    // Table
    autoTable(doc, {
        startY: 40,
        head: [["Médico", "Total", "Conf.", "Turno Día", "Noche", "Finde", "Horas", "Tard..", "Tard Sev."]],
        body: summaries.map(s => [
            s.doctorName,
            s.totalShifts.toString(),
            s.confirmedShifts.toString(),
            s.dayShifts.toString(),
            s.nightShifts.toString(),
            s.weekendShifts.toString(),
            s.totalHours.toFixed(2),
            s.tardanzas.toString(),
            s.tardanzasSeveras.toString()
        ]),
        foot: [totalsRow],
        styles: { fontSize: 8, cellPadding: 3 },
        headStyles: { fillColor: [37, 99, 235], textColor: 255 }, // blue-600
        alternateRowStyles: { fillColor: [248, 250, 252] },
        footStyles: { fillColor: [203, 213, 225], textColor: [15, 23, 42], fontStyle: "bold" }, // slate-300 bg, slate-900 text
    })

    // Page numbers
    const pageCount = doc.getNumberOfPages()
    for (let i = 1; i <= pageCount; i++) {
        doc.setPage(i)
        doc.setFontSize(8)
        doc.setTextColor(100, 116, 139)
        const pageWidth = doc.internal.pageSize.getWidth()
        const pageHeight = doc.internal.pageSize.getHeight()
        doc.text(`Página ${i} de ${pageCount}`, pageWidth - 14, pageHeight - 8, { align: "right" })
    }

    doc.save(`${title.replace(/\s+/g, "_")}.pdf`)
}

export const ADMISSION_ORIGIN_LABELS: Record<AdmissionOrigin, string> = {
    derivacion: "Derivación",
    consultorio: "Consultorio",
}

/** Stored as liquidations.detail: keep old fields readable when changing it */
export interface LiquidationPDFData {
    doctorName: string
    period: string
    mode: LiquidationMode
    admissionRate: number
    shifts: ({ date: string; label: string; clockIn: string; clockOut: string; edited: boolean; reason?: string } & PaidHours)[]
    admissions: { date: string; patient: string; document: string; origin: string }[]
    extras: ExtraItem[]
    result: ReturnType<typeof calculateLiquidation>
}

/**
 * Generates the PDF of one doctor's liquidation: amounts first, then the detail that backs them
 */
export async function generateLiquidationPDF(data: LiquidationPDFData, issuedAt: string, voided = false) {
    const { jsPDF } = await import("jspdf")
    const autoTable = (await import("jspdf-autotable")).default
    const { result } = data
    const logoBase64 = await getBase64ImageFromURL("/logo.png").catch(() => "")

    const doc = new jsPDF()
    if (logoBase64) {
        try {
            doc.addImage(logoBase64, "PNG", 176, 10, 20, 20)
        } catch (e) {
            console.error("Error adding logo to PDF:", e)
        }
    }

    doc.setFontSize(20)
    doc.setTextColor(30, 41, 59)
    doc.text(voided ? "Liquidación de Honorarios (ANULADA)" : "Liquidación de Honorarios", 14, 20)
    doc.setFontSize(13)
    doc.text(data.doctorName, 14, 28)
    doc.setFontSize(10)
    doc.setTextColor(100, 116, 139)
    const issueDate = new Date(issuedAt).toLocaleDateString("es-AR", { timeZone: ARG_TIMEZONE })
    doc.text(`Período: ${data.period}  ·  Fecha de liquidación: ${issueDate}`, 14, 35)

    const summary: string[][] = []
    if (data.mode !== "admissions") {
        summarizeHours(data.shifts).forEach((l) =>
            summary.push([l.concept, `${l.hours.toLocaleString("es-AR")} h`, l.rate === null ? "" : formatMoney(l.rate), formatMoney(l.amount)]),
        )
    }
    if (data.mode !== "hours") {
        summary.push(["Internaciones", String(result.admissionCount), formatMoney(data.admissionRate), formatMoney(result.admissionsAmount)])
    }
    data.extras.forEach((e) => summary.push([e.concept, "", "", formatMoney(e.amount)]))

    const right = { halign: "right" as const }
    autoTable(doc, {
        startY: 42,
        head: [["Concepto", "Cantidad", "Valor", "Importe"]],
        body: summary,
        foot: [["TOTAL", "", "", formatMoney(result.total)]],
        styles: { fontSize: 10, cellPadding: 3 },
        headStyles: { fillColor: [37, 99, 235], textColor: 255 },
        footStyles: { fillColor: [203, 213, 225], textColor: [15, 23, 42], fontStyle: "bold" },
        columnStyles: { 1: right, 2: right, 3: right },
        didParseCell: ({ section, column, cell }) => {
            if (section !== "body" && column.index > 0) cell.styles.halign = "right"
        },
    })

    // Detail tables follow each other; autotable leaves the last position on the document
    const nextY = () => (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10
    const detail = (title: string, head: string[], body: string[][]) =>
        autoTable(doc, {
            startY: nextY(),
            head: [[{ content: title, colSpan: head.length, styles: { fillColor: [255, 255, 255], textColor: [30, 41, 59], fontSize: 11 } }], head],
            body,
            styles: { fontSize: 8, cellPadding: 2 },
            headStyles: { fillColor: [59, 130, 246], textColor: 255 },
            alternateRowStyles: { fillColor: [248, 250, 252] },
        })

    if (data.mode !== "admissions" && data.shifts.length > 0) {
        detail(
            "Detalle de guardias",
            ["Fecha", "Guardia", "Entrada", "Salida", "Horas", "Valor hora", "Feriado", "Importe"],
            data.shifts.map((s) => [
                s.date, s.label, s.clockIn, s.clockOut,
                s.hours.toLocaleString("es-AR") + (s.edited ? " *" : ""), formatMoney(s.rate),
                s.holidayPercent > 0 ? `+${s.holidayPercent.toLocaleString("es-AR")}%` : "", formatMoney(hoursAmount(s) + holidayAmount(s)),
            ]),
        )
        const edited = data.shifts.filter((s) => s.edited)
        if (edited.length > 0) {
            // Liquidations saved before the reason existed show a dash
            detail("* Horas corregidas manualmente al liquidar", ["Fecha", "Guardia", "Motivo"], edited.map((s) => [s.date, s.label, s.reason || "—"]))
        }
    }
    if (data.mode !== "hours" && data.admissions.length > 0) {
        detail(
            "Detalle de internaciones",
            ["Fecha", "Paciente", "Documento", "Origen"],
            data.admissions.map((a) => [a.date, a.patient, a.document, a.origin]),
        )
    }

    doc.save(`Liquidacion_${data.doctorName}_${data.period}.pdf`.replace(/[\s/–]+/g, "_"))
}

// Helper functions
function formatDateForExport(dateStr: string): string {
    const date = parseShiftDateTime(dateStr)
    return date.toLocaleDateString("es-ES", { year: "numeric", month: "2-digit", day: "2-digit" })
}

function formatTimeForExport(dateTimeStr: string): string {
    return new Date(dateTimeStr).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" })
}

function formatArea(area: string): string {
    const areaMap: Record<string, string> = {
        consultorio: "Consultorio",
        internacion: "Internación",
        refuerzo: "Refuerzo",
        piso: "Piso",
        completo: "Consultorio",
    }
    return areaMap[area] || area
}

function formatStatus(status: string): string {
    const statusMap: Record<string, string> = {
        new: "Nueva",
        free: "Libre",
        confirmed: "Confirmada",
        rejected: "Rechazada",
        free_pending: "Pendiente +12h",
    }
    return statusMap[status] || status
}

/**
 * Converts an image URL to a base64 string
 */
export async function getBase64ImageFromURL(url: string): Promise<string> {
    return new Promise((resolve, reject) => {
        if (typeof window === 'undefined') {
            resolve("")
            return
        }
        const img = new Image()
        img.setAttribute("crossOrigin", "anonymous")
        img.onload = () => {
            const canvas = document.createElement("canvas")
            canvas.width = img.width
            canvas.height = img.height
            const ctx = canvas.getContext("2d")
            ctx?.drawImage(img, 0, 0)
            const dataURL = canvas.toDataURL("image/png")
            resolve(dataURL)
        }
        img.onerror = (error) => {
            reject(error)
        }
        img.src = url
    })
}
