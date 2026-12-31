import { createHmac, timingSafeEqual } from "node:crypto"

const VALID_DAYS = 30

const sign = (payload: string) =>
  createHmac("sha256", process.env.SUPABASE_SERVICE_ROLE_KEY!).update(`invitation:${payload}`).digest("base64url")

/** Reusable, unlike Supabase links: whoever leaves the onboarding halfway continues with the same one. */
export function createInvitationToken(userId: string) {
  const payload = `${userId}.${Date.now() + VALID_DAYS * 24 * 60 * 60 * 1000}`
  return `${payload}.${sign(payload)}`
}

/** The invited user's id, or null when the token was altered or has expired. */
export function readInvitationToken(token: string) {
  const [userId, expiresAt, signature] = token.split(".")
  if (!userId || !expiresAt || !signature) return null
  const expected = Buffer.from(sign(`${userId}.${expiresAt}`))
  const received = Buffer.from(signature)
  if (expected.length !== received.length || !timingSafeEqual(expected, received)) return null
  return Number(expiresAt) > Date.now() ? userId : null
}
