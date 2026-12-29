// Run: node --experimental-strip-types --test lib/actions/auth.test.mjs
import test from "node:test"
import assert from "node:assert/strict"
import { registerHooks } from "node:module"

// auth.ts runs as is; the session, the database and the emails are replaced
const STUBS = {
    "next/cache": "export const revalidatePath = () => {}",
    "next/navigation": "export const redirect = null",
    "@/lib/supabase/server": "export const getSupabaseAdminClient = async () => globalThis.adminDb, getSupabaseServerClient = async () => globalThis.sessionDb",
    "@/lib/notifications/email": "export const sendPasswordRecoveryEmail = null, sendInvitationEmail = async (...args) => { globalThis.emails.push(args); return { success: true } }",
}
registerHooks({
    resolve: (name, context, next) => {
        if (STUBS[name]) return { url: `data:text/javascript,${encodeURIComponent(STUBS[name])}`, shortCircuit: true }
        return next(name.startsWith("@/") ? new URL(`../../${name.slice(2)}.ts`, import.meta.url).href : name, context)
    },
})

const { inviteUser } = await import("./auth.ts")

const ana = { role: "doctor", firstName: "Ana", lastName: "Pérez", email: " Ana@Clinica.com ", phoneNumber: "+54 9 11 1234-5678" }

const as = (role, profileError = null) => {
    globalThis.emails = []
    globalThis.created = []
    globalThis.deleted = []
    globalThis.profiles = []
    globalThis.sessionDb = {
        auth: { getUser: async () => ({ data: { user: role && { id: "me" } } }) },
        from: () => ({ select: () => ({ eq: () => ({ single: async () => ({ data: { id: "me", role }, error: null }) }) }) }),
    }
    globalThis.adminDb = {
        auth: {
            admin: {
                createUser: async (user) => (created.push(user), { data: { user: { id: "new" } }, error: null }),
                deleteUser: async (id) => deleted.push(id),
                generateLink: async () => ({ data: { properties: { action_link: "https://link" } }, error: null }),
            },
        },
        from: () => ({ insert: async (row) => (profiles.push(row), { error: profileError }) }),
    }
}

test("only administrators invite", async () => {
    for (const role of [null, "doctor", "honorarios"]) {
        as(role)
        assert.equal((await inviteUser(ana)).error, "No autorizado")
        assert.equal(created.length, 0)
    }
})

test("nobody is invited as administrator", async () => {
    as("administrator")
    assert.ok((await inviteUser({ ...ana, role: "administrator" })).error)
    assert.equal(created.length, 0)
})

test("a doctor is created with their phone and gets the link", async () => {
    as("administrator")
    assert.deepEqual(await inviteUser(ana), { success: true, emailSent: true })
    assert.equal(profiles[0].role, "doctor")
    assert.equal(profiles[0].email, "ana@clinica.com")
    assert.equal(profiles[0].phone_number, ana.phoneNumber)
    assert.deepEqual(emails, [["ana@clinica.com", "Ana Pérez", "https://link"]])
})

test("doctors need a valid phone, billing accounts do not", async () => {
    as("administrator")
    assert.ok((await inviteUser({ ...ana, phoneNumber: "" })).error)
    assert.equal((await inviteUser({ ...ana, role: "honorarios", phoneNumber: "" })).error, undefined)
})

test("a failed profile frees the email", async () => {
    as("administrator", { message: "x" })
    assert.ok((await inviteUser(ana)).error)
    assert.deepEqual(deleted, ["new"])
    assert.equal(emails.length, 0)
})
