// Run: node --experimental-strip-types --test lib/utils/notifications.test.mjs
import test from "node:test"
import assert from "node:assert/strict"
import { withoutRepeatedNotices } from "./notifications.ts"

const notice = (id, extra) => ({ id, type: "shift_transferred", shift_id: "g1", doctor_id: null, created_at: "t1", ...extra })
const ids = (list) => withoutRepeatedNotices(list).map((n) => n.id)

test("the administrator who receives the shift sees one notice", () => {
    assert.deepEqual(ids([notice("role"), notice("mine", { doctor_id: "jorge" })]), ["mine"])
})

test("other administrators and other notices are kept", () => {
    assert.deepEqual(ids([notice("role")]), ["role"])
    assert.deepEqual(ids([notice("mine", { doctor_id: "jorge" }), notice("later", { created_at: "t2" }), notice("other", { shift_id: "g2" })]), ["mine", "later", "other"])
})

test("a shift released twice shows only its newest notice", () => {
    const free = (id, extra) => notice(id, { type: "free_shift_available", doctor_id: "ana", ...extra })
    assert.deepEqual(ids([free("new", { created_at: "t2" }), free("old"), free("other", { shift_id: "g2" })]), ["new", "other"])
})
