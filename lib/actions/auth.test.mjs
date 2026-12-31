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

process.env.SUPABASE_SERVICE_ROLE_KEY = "test-key"
const { inviteUser, startInvitation } = await import("./auth.ts")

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
                generateLink: async () => ({ data: { properties: { hashed_token: "tok" } }, error: null }),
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
    assert.equal(created[0].user_metadata.must_set_password, true)
    assert.equal(profiles[0].role, "doctor")
    assert.equal(profiles[0].email, "ana@clinica.com")
    assert.equal(profiles[0].phone_number, ana.phoneNumber)
    assert.deepEqual(emails[0].slice(0, 2), ["ana@clinica.com", "Ana Pérez"])
    assert.match(emails[0][2], /\/auth\/invitation#new\./)
})

test("the same invitation works until the password is created", async (t) => {
    as("administrator")
    await inviteUser(ana)
    const token = emails[0][2].split("#")[1]
    const metadata = { must_set_password: true }
    const sessions = []
    adminDb.auth.admin.getUserById = async (id) => ({ data: { user: { id, email: "ana@clinica.com", user_metadata: metadata } }, error: null })
    sessionDb.auth.verifyOtp = async (otp) => (sessions.push(otp.token_hash), { error: null })

    assert.deepEqual(await startInvitation(token), {})
    assert.deepEqual(await startInvitation(token), {})
    assert.deepEqual(sessions, ["tok", "tok"])

    const [, expiresAt, signature] = token.split(".")
    for (const forged of ["", "x", `other.${expiresAt}.${signature}`, `new.${Number(expiresAt) + 1}.${signature}`, `${token}x`]) {
        assert.deepEqual(await startInvitation(forged), { error: "invalid" })
    }
    metadata.must_set_password = false
    assert.deepEqual(await startInvitation(token), { error: "finished" })

    metadata.must_set_password = true
    t.mock.timers.enable({ apis: ["Date"], now: Number(expiresAt) })
    assert.deepEqual(await startInvitation(token), { error: "invalid" })
    assert.equal(sessions.length, 2)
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
