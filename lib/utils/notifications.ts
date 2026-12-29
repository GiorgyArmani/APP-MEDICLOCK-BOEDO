import type { Notification } from "@/lib/supabase/types"

type Row = Pick<Notification, "type" | "shift_id" | "doctor_id" | "created_at">

/**
 * An administrator who receives a transferred shift gets both the personal notice and the one for all
 * administrators. Both are inserted together, so they share created_at: only the personal one is kept.
 */
export function withoutRepeatedNotices<T extends Row>(notifications: T[]): T[] {
    const key = (n: Row) => `${n.type}|${n.shift_id}|${n.created_at}`
    const personal = new Set(notifications.filter((n) => n.doctor_id && n.shift_id).map(key))
    return notifications.filter((n) => n.doctor_id || !personal.has(key(n)))
}
