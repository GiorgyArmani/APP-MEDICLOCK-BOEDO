// Run: node --experimental-strip-types --test lib/actions/liquidation.test.mjs
import test from "node:test"
import assert from "node:assert/strict"
import { registerHooks } from "node:module"

// liquidation.ts runs as is; the session and the database are replaced
const STUBS = {
    "next/cache": "export const revalidatePath = () => {}",
    "@/lib/supabase/server": "export const getSupabaseAdminClient = async () => globalThis.db",
    "@/lib/actions/auth": "export const getCurrentDoctor = async () => globalThis.user",
    "@/lib/utils/export-utils": "export const ADMISSION_ORIGIN_LABELS = { derivacion: 'Derivación', consultorio: 'Consultorio' }",
}
registerHooks({
    resolve: (name, context, next) => {
        if (STUBS[name]) return { url: `data:text/javascript,${encodeURIComponent(STUBS[name])}`, shortCircuit: true }
        return next(name.startsWith("@/") ? new URL(`../../${name.slice(2)}.ts`, import.meta.url).href : name, context)
    },
})

const { getShiftAdmissions, removeAdmission, reopenShift, saveAdmission } = await import("./liquidation.ts")

const input = { patientName: "Ana Pérez", documentNumber: "12.345.678", origin: "derivacion" }

/** In-memory tables with the few query methods these actions use */
const reset = (role, shift = {}) => {
    globalThis.user = role && { id: "me", role, full_name: "Marta Ruiz" }
    const tables = globalThis.tables = {
        shifts: [{ id: "s1", doctor_id: "doc", status: "confirmed", shift_date: "2026-01-10", closed_at: "x", ...shift }],
        shift_admissions: [{ id: "a1", shift_id: "s1", doctor_id: "doc", patient_name: "Juan Gil", document_number: "87654321", origin: "consultorio" }],
        shift_events: [],
    }
    globalThis.db = {
        from: (name) => {
            const filters = []
            let action = () => {}
            const run = () => {
                const rows = tables[name].filter((r) => filters.every(([k, v]) => r[k] === v))
                action(rows)
                return { data: structuredClone(rows[0] ?? null), error: null }
            }
            const query = {
                select: () => query,
                eq: (k, v) => (filters.push([k, v]), query),
                update: (fields) => (action = (rows) => rows.forEach((r) => Object.assign(r, fields)), query),
                delete: () => (action = (rows) => (tables[name] = tables[name].filter((r) => !rows.includes(r))), query),
                insert: async (row) => (tables[name].push(row), { error: null }),
                single: async () => run(),
                maybeSingle: async () => run(),
                then: (resolve) => resolve(run()),
            }
            return query
        },
    }
}

test("doctors cannot change admissions through billing", async () => {
    for (const role of [null, "doctor"]) {
        reset(role)
        assert.equal((await saveAdmission("s1", input)).error, "No autorizado")
        assert.equal((await saveAdmission("s1", input, "a1")).error, "No autorizado")
        assert.equal(tables.shift_admissions[0].patient_name, "Juan Gil")
    }
})

test("billing adds to a closed shift, in the name of its doctor", async () => {
    reset("honorarios")
    assert.deepEqual(await saveAdmission("s1", input), { success: true })
    assert.deepEqual(tables.shift_admissions[1], { shift_id: "s1", doctor_id: "doc", patient_name: "Ana Pérez", document_number: "12345678", origin: "derivacion" })
    assert.equal(tables.shift_events[0].event_type, "admission_added")
    assert.equal(tables.shift_events[0].doctor_id, "me")
})

test("a correction records who did it, the old data and the new", async () => {
    reset("honorarios")
    assert.deepEqual(await saveAdmission("s1", input, "a1"), { success: true })
    assert.equal(tables.shift_admissions.length, 1)
    assert.equal(tables.shift_admissions[0].document_number, "12345678")
    assert.equal(tables.shift_events[0].notes, "Marta Ruiz corrigió una internación: Juan Gil (87654321, Consultorio) → Ana Pérez (12345678, Derivación)")
})

test("only administrators remove admissions and reopen shifts", async () => {
    for (const role of [null, "doctor", "honorarios"]) {
        reset(role)
        assert.equal((await removeAdmission("a1")).error, "No autorizado")
        assert.equal((await reopenShift("s1")).error, "No autorizado")
        assert.equal((await getShiftAdmissions("s1")).error, "No autorizado")
        assert.equal(tables.shift_admissions.length, 1)
        assert.equal(tables.shifts[0].closed_at, "x")
    }
    reset("administrator")
    assert.deepEqual(await reopenShift("s1"), { success: true })
    assert.equal(tables.shifts[0].closed_at, null)
})

test("a removal records what was removed", async () => {
    reset("administrator")
    assert.deepEqual(await removeAdmission("a1"), { success: true })
    assert.equal(tables.shift_admissions.length, 0)
    assert.match(tables.shift_events[0].notes, /Marta Ruiz quitó .*Juan Gil/)
    assert.ok((await removeAdmission("a1")).error)
    assert.equal(tables.shift_events.length, 1)
})

test("free, future or mismatched shifts are rejected", async () => {
    for (const shift of [{ status: "free", doctor_id: null }, { status: "new" }, { shift_date: "2999-01-01" }]) {
        reset("honorarios", shift)
        assert.ok((await saveAdmission("s1", input)).error)
        assert.equal(tables.shift_admissions.length, 1)
    }
    reset("honorarios")
    assert.ok((await saveAdmission("s1", input, "other")).error)
    assert.equal(tables.shift_events.length, 0)
})
