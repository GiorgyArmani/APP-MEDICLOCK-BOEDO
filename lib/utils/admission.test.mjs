// Run: node --experimental-strip-types --test lib/utils/admission.test.mjs
import test from "node:test"
import assert from "node:assert/strict"
import { parseAdmission } from "./admission.ts"

const input = { patientName: "  Ana   Pérez ", documentNumber: "12.345.678", origin: "derivacion" }

test("the same document is stored the same way however it is typed", () => {
    assert.deepEqual(parseAdmission(input).fields, { patient_name: "Ana Pérez", document_number: "12345678", origin: "derivacion" })
    assert.equal(parseAdmission({ ...input, documentNumber: "ab 123-456" }).fields.document_number, "AB123456")
})

test("incomplete or invalid admissions are rejected", () => {
    for (const bad of [{ patientName: "  " }, { patientName: "a".repeat(121) }, { documentNumber: "123" }, { documentNumber: "" }, { origin: "otro" }]) {
        assert.ok(parseAdmission({ ...input, ...bad }).error)
    }
})
