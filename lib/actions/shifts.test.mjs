// Run: node --experimental-strip-types --test lib/actions/shifts.test.mjs
import test from "node:test"
import assert from "node:assert/strict"
import { registerHooks } from "node:module"

// shifts.ts runs as is; the session, the database and everything acceptFreeShift does not decide with are replaced
const STUBS = {
    "next/cache": "export const revalidatePath = () => {}",
    "@/lib/actions/auth": "export const getCurrentDoctor = async () => globalThis.user",
    "@/lib/supabase/server": "export const getSupabaseAdminClient = async () => globalThis.db, getSupabaseServerClient = async () => globalThis.session()",
    "@/lib/notifications/assignment": "export const notifyAssignment = null",
    "@/lib/notifications/in-app": "export const notifyFreeShift = async () => {}",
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

const { acceptFreeShift, createShift, deleteShift, updateShift, updateShiftStatus } = await import("./shifts.ts")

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

test("only administrators create, edit or delete shifts", async () => {
    const actions = [() => createShift({}), () => updateShift("g1", { clock_out: "2027-01-04T17:00:00Z" }), () => deleteShift("g1")]
    for (const user of [null, { id: "me", role: "doctor" }, { id: "me", role: "honorarios" }]) {
        globalThis.user = user
        for (const action of actions) assert.deepEqual(await action(), { error: "No autorizado" })
    }
    // An administrator gets past the check and reaches the database, which is not replaced here
    globalThis.user = { id: "me", role: "administrator" }
    for (const action of actions) await assert.rejects(action, TypeError)
})

test("a doctor's own action is logged in their name without going through RLS", async () => {
    const events = []
    const client = (canLog) => ({
        auth: { getUser: async () => ({ data: { user: { id: "ana" } }, error: null }) },
        from(table) {
            const row = table === "doctors" ? { id: "ana", role: "doctor" } : { id: "g1", doctor_id: "ana", status: "confirmed", shift_date: "2027-01-04", shift_hours: "8-14" }
            const query = new Proxy({}, {
                get: (_, key) => {
                    if (key === "then") return (done) => done({ data: row, error: null })
                    return (value) => {
                        if (key === "insert" && table === "shift_events") {
                            assert.ok(canLog, "the session client cannot insert events")
                            events.push(value)
                        }
                        return query
                    }
                },
            })
            return query
        },
    })
    globalThis.session = () => client(false)
    globalThis.db = client(true)
    assert.equal((await updateShiftStatus("g1", "free", "beto")).error, undefined)
    assert.deepEqual(events, [{ shift_id: "g1", event_type: "freed", doctor_id: "ana" }])
})
