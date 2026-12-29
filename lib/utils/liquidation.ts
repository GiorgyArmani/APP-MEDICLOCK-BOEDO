export type LiquidationMode = "hours" | "admissions" | "both"

type TimedShift = {
    shift_date: string
    shift_hours: string
    clock_in: string | null
    clock_out: string | null
    /** Set by the database when the shift was assigned already started to a doctor coming from the previous one */
    emergency_assigned_at?: string | null
}

const HOUR_MS = 3_600_000
/** Up to this delay the shift is paid from its start; past it, the first hour is lost */
export const LATE_GRACE_MINUTES = 35

/** An hour left up to this early still counts as complete */
export const EARLY_EXIT_GRACE_MINUTES = 10

// Shift hours are Argentina time, which has no daylight saving
export const shiftStart = (shift: Pick<TimedShift, "shift_date" | "shift_hours">) =>
    new Date(`${shift.shift_date}T${String(parseInt(shift.shift_hours, 10)).padStart(2, "0")}:00:00-03:00`).getTime()

/** Moment from which lateness counts */
export const expectedArrival = (shift: Pick<TimedShift, "shift_date" | "shift_hours" | "emergency_assigned_at">) =>
    shift.emergency_assigned_at ? new Date(shift.emergency_assigned_at).getTime() : shiftStart(shift)

export function losesFirstHour(shift: TimedShift): boolean {
    if (!shift.clock_in || scheduledHours(shift.shift_hours) === null) return false
    return new Date(shift.clock_in).getTime() - expectedArrival(shift) > LATE_GRACE_MINUTES * 60_000
}

export function leftEarly(shift: TimedShift): boolean {
    const scheduled = scheduledHours(shift.shift_hours)
    if (!shift.clock_out || scheduled === null) return false
    return new Date(shift.clock_out).getTime() < shiftStart(shift) + scheduled * HOUR_MS - EARLY_EXIT_GRACE_MINUTES * 60_000
}

/** Only complete hours are paid, never past the end of the shift. An hour started late or left before its end does not count. */
export function paidHours(shift: TimedShift): number {
    if (!shift.clock_in || !shift.clock_out) return 0
    const scheduled = scheduledHours(shift.shift_hours)
    if (scheduled === null) return Math.floor(workedHours(shift.clock_in, shift.clock_out))
    const start = shiftStart(shift)
    const lostHours = losesFirstHour(shift) ? Math.ceil((new Date(shift.clock_in).getTime() - start) / HOUR_MS) : 0
    const completedHours = Math.floor((new Date(shift.clock_out).getTime() + EARLY_EXIT_GRACE_MINUTES * 60_000 - start) / HOUR_MS)
    return Math.max(0, Math.min(scheduled, completedHours) - lostHours)
}

/** Keys of billing_values that are not a shift type */
export const ADMISSION_KEY = "admission"
export const HOLIDAY_KEY = "holiday_percent"

export interface PaidHours {
    hours: number
    rate: number
    /** Surcharge over the shift amount; 0 when it is not a holiday */
    holidayPercent: number
}

export interface ExtraItem {
    concept: string
    /** Negative for discounts */
    amount: number
}

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100

/** Hours between check-in and check-out; 0 while either is missing. */
export function workedHours(clockIn: string | null, clockOut: string | null): number {
    if (!clockIn || !clockOut) return 0
    return Math.max(0, round2((new Date(clockOut).getTime() - new Date(clockIn).getTime()) / 3_600_000))
}

/** Length of a "8-14" / "20-8" schedule; null when it has none ("variable"). */
export function scheduledHours(shiftHours: string): number | null {
    const [start, end] = shiftHours.split("-").map((h) => parseInt(h, 10))
    if (!Number.isFinite(start) || !Number.isFinite(end)) return null
    return end > start ? end - start : end + 24 - start
}

export const hoursAmount = (shift: PaidHours) => round2(shift.hours * shift.rate)
export const holidayAmount = (shift: PaidHours) => round2((hoursAmount(shift) * shift.holidayPercent) / 100)

/** One line per shift type and value, then one per holiday surcharge. Adds up rounded shifts, so detail and total always match. */
export function summarizeHours(shifts: (PaidHours & { label: string })[]) {
    const lines = new Map<string, { concept: string; hours: number; rate: number | null; amount: number }>()
    const add = (concept: string, rate: number | null, hours: number, amount: number) => {
        const key = `${concept}|${rate}`
        const line = lines.get(key) ?? { concept, rate, hours: 0, amount: 0 }
        lines.set(key, { ...line, hours: round2(line.hours + hours), amount: round2(line.amount + amount) })
    }
    const paid = shifts.filter((s) => s.hours > 0)
    paid.forEach((s) => add(s.label, s.rate, s.hours, hoursAmount(s)))
    paid.filter((s) => s.holidayPercent > 0).forEach((s) =>
        add(`Recargo feriado ${s.holidayPercent.toLocaleString("es-AR")}%`, null, s.hours, holidayAmount(s)),
    )
    return [...lines.values()]
}

export function calculateLiquidation(input: {
    mode: LiquidationMode
    shifts: PaidHours[]
    admissionCount: number
    admissionRate: number
    extras: ExtraItem[]
}) {
    const shifts = input.mode === "admissions" ? [] : input.shifts
    const totalHours = round2(shifts.reduce((sum, s) => sum + s.hours, 0))
    const admissionCount = input.mode === "hours" ? 0 : input.admissionCount
    const hoursTotal = round2(shifts.reduce((sum, s) => sum + hoursAmount(s) + holidayAmount(s), 0))
    const admissionsAmount = round2(admissionCount * input.admissionRate)
    const extrasAmount = round2(input.extras.reduce((sum, e) => sum + e.amount, 0))
    return {
        totalHours,
        admissionCount,
        hoursAmount: hoursTotal,
        admissionsAmount,
        extrasAmount,
        total: round2(hoursTotal + admissionsAmount + extrasAmount),
    }
}

export function formatMoney(amount: number): string {
    return amount.toLocaleString("es-AR", { style: "currency", currency: "ARS" })
}

export const LIQUIDATION_MODE_LABELS: Record<LiquidationMode, string> = {
    both: "Horas e internaciones",
    hours: "Horas",
    admissions: "Internaciones",
}

/** Hours and admissions of a period can be paid separately; anything else would pay something twice. */
export function paysSameThing(a: LiquidationMode, b: LiquidationMode): boolean {
    return a === "both" || b === "both" || a === b
}

/** "2026-12-01" -> "01/12/2026" */
export const formatDateOnly = (date: string) => date.split("-").reverse().join("/")
