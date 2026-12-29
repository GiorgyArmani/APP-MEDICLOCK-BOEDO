import test from "node:test"
import assert from "node:assert/strict"
import { dueReminder } from "./reminders.ts"

test("reminders of a 14-20 shift", () => {
    const at = (time) => Date.parse(`2026-12-01T${time}:00-03:00`)
    const due = (time, clockedIn, clockedOut = false) =>
        dueReminder({ start: at("14:00"), end: at("20:00"), clockedIn, clockedOut }, at(time))
    assert.equal(due("13:49", false), null)
    assert.equal(due("13:50", false), "before_start")
    assert.equal(due("14:05", false), null)
    assert.equal(due("14:15", false), "missing_clock_in")
    assert.equal(due("14:36", false), null)
    assert.equal(due("14:20", true), null)
    assert.equal(due("19:55", true), null)
    assert.equal(due("20:00", true), "shift_end")
    assert.equal(due("20:30", true), "missing_clock_out")
    assert.equal(due("22:00", true), null)
    assert.equal(due("20:30", true, true), null)
    assert.equal(due("20:30", false), null) // never came: nothing to check out
})
