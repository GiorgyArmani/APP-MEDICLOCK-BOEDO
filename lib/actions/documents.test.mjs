// Run: node --experimental-strip-types --test lib/actions/documents.test.mjs
import test from "node:test"
import assert from "node:assert/strict"
import { registerHooks } from "node:module"

// documents.ts runs as is; the session and the storage are replaced
const STUBS = {
    "@/lib/actions/auth": "export const getCurrentDoctor = async () => globalThis.user",
    "@/lib/supabase/server": "export const getSupabaseAdminClient = async () => globalThis.db",
}
registerHooks({
    resolve: (name, context, next) => {
        if (STUBS[name]) return { url: `data:text/javascript,${encodeURIComponent(STUBS[name])}`, shortCircuit: true }
        return next(name.startsWith("@/") ? new URL(`../../${name.slice(2)}.ts`, import.meta.url).href : name, context)
    },
})

const { createDocumentUpload, getDoctorDocuments, hasPendingDocuments, mustUploadDocuments, notifyDocumentsReady } = await import("./documents.ts")

const as = (user, files = [], error = null) => {
    globalThis.user = user
    globalThis.storageCalls = 0
    globalThis.db = {
        from: () => ({ select: () => ({ eq: () => ({ single: async () => ({ data: { full_name: "Ana Pérez" } }) }) }) }),
        storage: {
            from: () => (storageCalls++, {
                list: async () => ({ data: error ? null : files.map((name) => ({ name, updated_at: "2026-12-30", metadata: { mimetype: "image/png" } })), error }),
                createSignedUrl: async (path, _, options) => ({ data: { signedUrl: `${path}?${options?.download ?? ""}` }, error: null }),
                createSignedUploadUrl: async (path) => ({ data: { path, token: "t" }, error: null }),
            }),
        },
    }
}
const ana = { id: "ana", role: "doctor", created_at: "2026-12-30T10:00:00+00:00" }

test("a doctor cannot read someone else's documents", async () => {
    for (const user of [null, { ...ana, id: "beto" }]) {
        as(user, ["dni"])
        assert.deepEqual(await getDoctorDocuments("ana"), { documents: [], error: "No autorizado" })
        assert.equal(storageCalls, 0)
    }
})

test("the doctor, billing and administrators read them", async () => {
    for (const user of [ana, { id: "h", role: "honorarios" }, { id: "a", role: "administrator" }]) {
        as(user, ["dni", "cv"])
        const { documents } = await getDoctorDocuments("ana")
        assert.deepEqual(documents.map((d) => d.kind), ["dni", "cv"])
        assert.equal(documents[0].downloadUrl, "ana/dni?DNI - Ana Pérez.png")
    }
})

test("uploads only go to the own folder and to a known document", async () => {
    as(ana)
    assert.equal((await createDocumentUpload("dni")).path, "ana/dni")
    assert.ok((await createDocumentUpload("../beto/dni")).error)
    as(null)
    assert.ok((await createDocumentUpload("dni")).error)
})

test("only new doctors with something missing are stopped", async () => {
    as(ana, ["dni", "cv", "matricula"])
    assert.equal(await mustUploadDocuments(), true)
    as(ana, ["dni", "cv", "matricula", "titulo"])
    assert.equal(await mustUploadDocuments(), false)
    as({ ...ana, created_at: "2026-12-29T23:00:00+00:00" })
    assert.equal(await mustUploadDocuments(), false)
    assert.equal(await hasPendingDocuments(), true)
    as({ ...ana, role: "administrator" })
    assert.equal(await mustUploadDocuments(), false)
    assert.equal(await hasPendingDocuments(), false)
    as(ana, [], { message: "storage down" })
    assert.equal(await mustUploadDocuments(), false)
})

test("billing is told once, when a new doctor has uploaded everything", async () => {
    const run = async (user, files, previous = [], error = null) => {
        as({ email: "ana@x.com", full_name: "Ana Pérez", ...user }, files, error)
        const inserted = []
        db.from = (table) => {
            const query = { select: () => query, eq: () => query, like: () => query, limit: async () => ({ data: previous }), insert: async (rows) => (inserted.push(...rows), {}) }
            if (table === "doctors") query.eq = async (column, value) => (assert.deepEqual([column, value], ["role", "honorarios"]), { data: [{ id: "h1" }, { id: "h2" }] })
            return query
        }
        await notifyDocumentsReady()
        return inserted
    }
    const all = ["dni", "cv", "matricula", "titulo"]
    const sent = await run(ana, all)
    assert.deepEqual(sent.map((n) => n.doctor_id), ["h1", "h2"])
    assert.match(sent[0].message, /Ana Pérez \(ana@x\.com\)/)
    assert.equal((await run(ana, all.slice(1))).length, 0)
    assert.equal((await run(ana, all, [{ id: "n" }])).length, 0)
    assert.equal((await run({ ...ana, created_at: "2026-12-29T23:00:00+00:00" }, all)).length, 0)
    assert.equal((await run({ ...ana, role: "administrator" }, all)).length, 0)
    assert.equal((await run(ana, all, [], { message: "storage down" })).length, 0)
})
