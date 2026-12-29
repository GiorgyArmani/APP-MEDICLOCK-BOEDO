// Run: node --experimental-strip-types --test lib/utils/liquidation.test.mjs
import test from "node:test"
import assert from "node:assert/strict"
import { calculateLiquidation, paidHours, paysSameThing, scheduledHours, summarizeHours, workedHours } from "./liquidation.ts"
import { cleanName, doctorNameFields, matchesName } from "./names.ts"

const base = { shifts: [6, 5.75, 12].map((hours) => ({ hours, rate: 15000.5, holidayPercent: 0 })), admissionCount: 3, admissionRate: 8000, extras: [] }

test("liquidates hours, admissions or both", () => {
    assert.equal(calculateLiquidation({ ...base, mode: "hours" }).total, 356261.88)
    assert.equal(calculateLiquidation({ ...base, mode: "admissions" }).total, 24000)
    assert.equal(calculateLiquidation({ ...base, mode: "both" }).total, 380261.88)
})

test("holidays add a percentage over the value of the shift", () => {
    const shifts = [
        { label: "Piso 8-14", hours: 6, rate: 10000, holidayPercent: 0 },
        { label: "Noche", hours: 11.67, rate: 13333.33, holidayPercent: 50 },
        { label: "Piso 8-14", hours: 5.5, rate: 10000, holidayPercent: 50 },
        { label: "Piso 8-14", hours: 1, rate: 12000, holidayPercent: 0 }, // value changed for a single shift
        { label: "Noche", hours: 0, rate: 0, holidayPercent: 50 },
    ]
    const lines = summarizeHours(shifts)
    assert.deepEqual(lines.map((l) => [l.concept, l.hours, l.amount]), [
        ["Piso 8-14", 11.5, 115000], ["Noche", 11.67, 155599.96], ["Piso 8-14", 1, 12000], ["Recargo feriado 50%", 17.17, 105299.98],
    ])
    const { total } = calculateLiquidation({ ...base, mode: "hours", shifts })
    assert.equal(total, 387899.94)
    assert.equal(Number(lines.reduce((sum, l) => sum + l.amount, 0).toFixed(2)), total)
})

test("extras add and subtract", () => {
    const extras = [{ concept: "Bono", amount: 1000 }, { concept: "Tardanza", amount: -400.5 }]
    assert.equal(calculateLiquidation({ ...base, mode: "admissions", extras }).total, 24599.5)
})

test("worked and scheduled hours", () => {
    assert.equal(workedHours("2026-12-01T23:00:00Z", "2026-12-02T10:30:00Z"), 11.5)
    assert.equal(workedHours("2026-12-01T23:00:00Z", null), 0)
    assert.equal(scheduledHours("8-14"), 6)
    assert.equal(scheduledHours("20-8"), 12)
    assert.equal(scheduledHours("variable"), null)
})

test("pays complete hours: no overtime, late hours lost past 35 minutes", () => {
    const pay = (clock_in, clock_out, shift_hours = "8-14") =>
        paidHours({ shift_date: "2026-12-01", shift_hours, clock_in: `2026-12-${clock_in}:00-03:00`, clock_out: `2026-12-${clock_out}:00-03:00` })
    assert.equal(pay("01T08:00", "01T14:00"), 6)
    assert.equal(pay("01T08:00", "01T17:30"), 6) // no overtime
    assert.equal(pay("01T08:35", "01T14:00"), 6) // within the grace period
    assert.equal(pay("01T08:36", "01T14:00"), 5) // first hour lost
    assert.equal(pay("01T09:00", "01T14:00"), 5)
    assert.equal(pay("01T09:30", "01T14:00"), 4) // the second hour started late too
    assert.equal(pay("01T10:00", "01T14:00"), 4)
    assert.equal(pay("01T09:30", "01T17:00"), 4) // staying longer does not make up for it
    assert.equal(pay("01T08:00", "01T12:30"), 4) // left early
    assert.equal(pay("01T08:00", "01T13:50"), 6) // 10 minutes of tolerance at the exit
    assert.equal(pay("01T08:00", "01T13:49"), 5)
    assert.equal(pay("01T08:00", "02T23:00"), 6) // forgot to check out until the next day
    assert.equal(pay("01T13:30", "01T13:40"), 0)
    assert.equal(pay("01T20:20", "02T09:00", "20-8"), 12)
    assert.equal(pay("01T20:50", "02T08:00", "20-8"), 11)
    assert.equal(pay("01T09:00", "01T12:15", "variable"), 3)
    assert.equal(paidHours({ shift_date: "2026-12-01", shift_hours: "8-14", clock_in: null, clock_out: null }), 0)
})

test("a shift assigned in an emergency counts lateness from the assignment", () => {
    const pay = (clock_in, emergency_assigned_at) => paidHours({
        shift_date: "2026-12-01", shift_hours: "14-20", clock_out: "2026-12-01T20:00:00-03:00",
        clock_in: `2026-12-01T${clock_in}:00-03:00`,
        emergency_assigned_at: emergency_assigned_at && `2026-12-01T${emergency_assigned_at}:00-03:00`,
    })
    assert.equal(pay("15:10", null), 4)
    assert.equal(pay("15:10", "15:00"), 6)
    assert.equal(pay("15:35", "15:00"), 6)
    assert.equal(pay("15:36", "15:00"), 4) // late after the assignment too
})

test("only hours and admissions can be paid separately", () => {
    assert.ok(!paysSameThing("hours", "admissions"))
    assert.ok(paysSameThing("hours", "hours"))
    assert.ok(paysSameThing("both", "admissions"))
})

test("names are standardized", () => {
    assert.equal(cleanName("  Dr.  JUAN   PÉREZ "), "Juan Pérez")
    assert.equal(cleanName("Drago"), "Drago")
    assert.equal(cleanName("María de la Cruz"), "María de la Cruz")
    assert.equal(doctorNameFields("Dra. ana", "o'connor").full_name, "Ana O'Connor")
    assert.equal(doctorNameFields("Ana", "  "), null)
})

test("name search ignores accents and word order", () => {
    assert.ok(matchesName("Juan Pérez", "perez ju"))
    assert.ok(matchesName("Juan Pérez", ""))
    assert.ok(!matchesName("Juan Pérez", "gomez"))
})
