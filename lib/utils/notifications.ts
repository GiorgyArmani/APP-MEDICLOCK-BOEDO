import type { Notification } from "@/lib/supabase/types"

type Row = Pick<Notification, "type" | "shift_id" | "doctor_id" | "created_at">

/**
 * An administrator who receives a transferred shift gets both the personal notice and the one for all
 * administrators. Both are inserted together, so they share created_at: only the personal one is kept.
 * A shift that is released more than once is announced each time: only the newest notice is kept.
 * Expects the newest first.
 */
export function withoutRepeatedNotices<T extends Row>(notifications: T[]): T[] {
    const key = (n: Row) => `${n.type}|${n.shift_id}|${n.created_at}`
    const personal = new Set(notifications.filter((n) => n.doctor_id && n.shift_id).map(key))
    const freeShifts = new Set<string>()
    return notifications.filter((n) => {
        if (n.type === "free_shift_available" && n.shift_id) {
            if (freeShifts.has(n.shift_id)) return false
            freeShifts.add(n.shift_id)
        }
        return n.doctor_id || !personal.has(key(n))
    })
}
