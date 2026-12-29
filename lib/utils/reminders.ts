export type ReminderKind = "before_start" | "missing_clock_in" | "shift_end" | "missing_clock_out"

const MINUTE = 60_000

/**
 * Reminder that applies at this moment, if any. Each one stays due for longer than the 5 minutes
 * between runs, so a delayed run does not skip it; shift_reminders avoids sending it twice.
 */
export function dueReminder(
    shift: { start: number; end: number; clockedIn: boolean; clockedOut: boolean },
    now: number,
): ReminderKind | null {
    if (shift.clockedOut) return null
    const sinceStart = (now - shift.start) / MINUTE
    const sinceEnd = (now - shift.end) / MINUTE
    if (!shift.clockedIn) {
        if (sinceStart >= -10 && sinceStart < 0) return "before_start"
        // Past 35 minutes the first hour is already lost
        return sinceStart >= 15 && sinceStart <= 35 ? "missing_clock_in" : null
    }
    if (sinceEnd >= 0 && sinceEnd < 30) return "shift_end"
    return sinceEnd >= 30 && sinceEnd < 120 ? "missing_clock_out" : null
}
