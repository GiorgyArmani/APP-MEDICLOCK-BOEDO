// Run: node --experimental-strip-types --test lib/actions/shifts.test.mjs
import test from "node:test"
import assert from "node:assert/strict"
import { registerHooks } from "node:module"

// shifts.ts runs as is; the session, the database and everything acceptFreeShift does not decide with are replaced
const STUBS = {
    "next/cache": "export const revalidatePath = () => {}",
    "@/lib/actions/auth": "export const getCurrentDoctor = async () => globalThis.user",
    "@/lib/supabase/server": "export const getSupabaseAdminClient = async () => globalThis.db, getSupabaseServerClient = null",
    "@/lib/notifications/assignment": "export const notifyAssignment = null",
    "@/lib/notifications/in-app": "export const notifyFreeShift = null",
    "@/lib/utils": "export const shiftsOverlap = () => false",
    "@/lib/utils/date-utils": "export const getArgentinaValidationDates = null, parseShiftDateTime = null, getMinutesDiffFromNow = null",
    "@/lib/utils/liquidation": "export const expectedArrival = null, LATE_GRACE_MINUTES = 0, scheduledHours = null",
    "@/lib/geo/geofence": "export const checkGeofence = null",
}
registerHooks({
    resolve: (name, context, next) =>
        STUBS[name] ? { url: `data:text/javascript,${encodeURIComponent(STUBS[name])}`, shortCircuit: true } : next(name, context),
})

// One free shift; records every write to the shifts table
globalThis.db = {
    from(table) {
        globalThis.dbCalls++
        const query = new Proxy({}, {
            get: (_, key) => {
                if (key === "then") return (done) => done({ data: { id: "g1", status: "free", shift_date: "2027-01-04", shift_hours: "8-14" }, error: null })
                return (value) => {
                    if (key === "update" && table === "shifts") globalThis.updates.push(value)
                    return query
                }
            },
        })
        return query
    },
}

const { acceptFreeShift } = await import("./shifts.ts")

const as = (user) => {
    globalThis.user = user
    globalThis.dbCalls = 0
    globalThis.updates = []
}

test("nobody takes a free shift for another doctor", async () => {
    for (const user of [null, { id: "beto", role: "doctor" }, { id: "admin", role: "administrator" }]) {
        as(user)
        assert.ok((await acceptFreeShift("g1", "ana")).error)
        assert.equal(globalThis.dbCalls, 0)
    }
})

test("doctors and administrators take free shifts for themselves", async () => {
    for (const user of [{ id: "ana", role: "doctor" }, { id: "admin", role: "administrator" }]) {
        as(user)
        assert.equal((await acceptFreeShift("g1", user.id)).error, undefined)
        assert.equal(globalThis.updates.length, 1)
        assert.equal(globalThis.updates[0].doctor_id, user.id)
    }
})
