// Run: node --experimental-strip-types --test lib/notifications/email.test.mjs
import test from "node:test"
import assert from "node:assert/strict"
import { registerHooks } from "node:module"

// email.ts runs as is; instead of leaving by SMTP, each email is kept in `sent`
const NODEMAILER = "export default { createTransport: () => ({ sendMail: async (mail) => (globalThis.sent.push(mail), { messageId: '1' }) }) }"
registerHooks({
    resolve: (name, context, next) => {
        if (name === "nodemailer") return { url: `data:text/javascript,${encodeURIComponent(NODEMAILER)}`, shortCircuit: true }
        return next(name.startsWith("@/") ? new URL(`../../${name.slice(2)}.ts`, import.meta.url).href : name, context)
    },
})
Object.assign(process.env, { SMTP_USER: "x", SMTP_PASSWORD: "x", DISABLE_EMAILS: "" })
globalThis.sent = []
const email = await import("./email.ts")

const ana = "Ana Pérez"
await email.sendInvitationEmail("a@b.c", ana, "https://mediclock.click/auth/invitation#token")
await email.sendPasswordRecoveryEmail("a@b.c", "https://x.supabase.co/verify?token=1&type=recovery")
await email.sendShiftAssignmentEmail({ doctorName: ana, doctorEmail: "a@b.c", shiftCategory: "consultorio_a_8_14", shiftHours: "8-14", shiftDate: "04/01/2027", notes: "Traer <b>sello</b>", transferredFrom: "Beto Ruiz" })
await email.sendRecurringShiftAssignmentEmail("a@b.c", ana, "noche_internacion_1", "20-8", ["05/01/2027", "12/01/2027", "19/01/2027"].map((date) => ({ date, notes: "Ingreso por guardia" })), "Ingreso por guardia")
await email.sendMonthlyScheduleEmail("a@b.c", ana, "Enero", [
    { date: "04/01/2027", hours: "8-14", category: "consultorio_a_8_14", status: "Confirmada" },
    { date: "12/01/2027", hours: "20-8", category: "noche_internacion_1", status: "Sin confirmar" },
])
const [invitation, recovery, shift, series, month] = sent

test("every email leads to its action, without emojis or missing data", () => {
    assert.equal(sent.length, 5)
    for (const { html, subject } of sent) {
        assert.doesNotMatch(html + subject, /undefined|\[object|\p{Extended_Pictographic}/u)
    }
    assert.match(invitation.html, /href="https:\/\/mediclock\.click\/auth\/invitation#token"/)
    assert.match(recovery.html, /href="https:\/\/x\.supabase\.co\/verify\?token=1&#38;type=recovery"/)
})

test("notes written by people are shown as text", () => {
    assert.match(shift.html, /Traer &#60;b&#62;sello/)
})

test("shifts are named as in the app and notes are not repeated on every row", () => {
    assert.match(shift.html, />Consultorio A</)
    assert.equal(shift.subject, "Te transfirieron una guardia: 04/01/2027, 8 a 14 h")
    assert.equal(series.html.split("Ingreso por guardia").length, 2)
    assert.match(month.html, /Tienes 2 guardias, 1 sin confirmar/)
})
