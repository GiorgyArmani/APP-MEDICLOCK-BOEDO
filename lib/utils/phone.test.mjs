// Run: node --experimental-strip-types --test lib/utils/phone.test.mjs
import test from "node:test"
import assert from "node:assert/strict"
import { toWhatsAppNumber } from "./phone.ts"

test("Argentine mobiles reach the same number however they are typed", () => {
    for (const raw of ["+54 9 11 1234-5678", "5491112345678", "+54 11 1234-5678", "0054 9 11 12345678", "11 1234-5678", "011 15 1234-5678", "9 11 1234 5678"]) {
        assert.equal(toWhatsAppNumber(raw), "5491112345678", raw)
    }
    assert.equal(toWhatsAppNumber("0351 15 123-4567"), "5493511234567")
    assert.equal(toWhatsAppNumber("+54 9 2944 12-3456"), "5492944123456")
})

test("other countries need the +", () => {
    assert.equal(toWhatsAppNumber("+598 94 123 456"), "59894123456")
})

test("invalid numbers are rejected", () => {
    for (const raw of [null, undefined, "", "1234-5678", "no tengo", "+54 9 11 1234"]) assert.equal(toWhatsAppNumber(raw), null)
})
