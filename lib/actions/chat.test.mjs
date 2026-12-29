// Run: node --experimental-strip-types --test lib/actions/chat.test.mjs
import test from "node:test"
import assert from "node:assert/strict"
import { registerHooks } from "node:module"

// chat.ts runs as is; the session, the database and the notifications are replaced
const STUBS = {
    "@/lib/actions/auth": "export const getCurrentDoctor = async () => globalThis.user",
    "@/lib/supabase/server": "export const getSupabaseAdminClient = async () => globalThis.db",
    "@/lib/notifications/chat-message": "export const insertChatMessage = async () => { globalThis.dbCalls++; return { data: {}, error: null } }",
    "@/lib/notifications/whatsapp": "export const isWhatsAppEnabled = () => false, sendWhatsAppText = null, sendWhatsAppTemplate = null",
}
registerHooks({
    resolve: (name, context, next) =>
        STUBS[name] ? { url: `data:text/javascript,${encodeURIComponent(STUBS[name])}`, shortCircuit: true } : next(name, context),
})

// Any query chain resolves to one row
globalThis.db = {
    from() {
        globalThis.dbCalls++
        const query = new Proxy({}, {
            get: (_, key) => (key === "then" ? (done) => done({ data: [{ id: "ana", doctor_id: "ana" }], error: null }) : () => query),
        })
        return query
    },
}

const { getChatMessages, sendChatMessage, markChatAsRead, getDoctorsWithUnreadCount } = await import("./chat.ts")

const as = (user) => {
    globalThis.user = user
    globalThis.dbCalls = 0
}
const ana = { id: "ana", role: "doctor" }
const admin = { id: "admin", role: "administrator" }

test("nobody reaches a thread that is not theirs", async () => {
    for (const user of [null, { id: "beto", role: "doctor" }, { id: "hon", role: "honorarios" }]) {
        as(user)
        assert.deepEqual(await getChatMessages("ana"), [])
        assert.ok((await markChatAsRead("ana", user?.id)).error)
        assert.ok((await sendChatMessage("ana", user?.id, "x")).error)
        assert.deepEqual(await getDoctorsWithUnreadCount(), [])
        assert.equal(globalThis.dbCalls, 0)
    }
})

test("nobody acts as another user", async () => {
    as(ana)
    assert.ok((await sendChatMessage("ana", "admin", "x")).error)
    assert.ok((await markChatAsRead("ana", "admin")).error)
    assert.equal(globalThis.dbCalls, 0)
})

test("doctors use their own thread and administrators any", async () => {
    for (const user of [ana, admin]) {
        as(user)
        assert.equal((await getChatMessages("ana")).length, 1)
        assert.ok((await sendChatMessage("ana", user.id, "x")).success)
        assert.ok((await markChatAsRead("ana", user.id)).success)
    }
    assert.equal((await getDoctorsWithUnreadCount()).length, 1)
})
