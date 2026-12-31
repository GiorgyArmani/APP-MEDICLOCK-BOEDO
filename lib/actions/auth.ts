"use server"

import { getSupabaseServerClient, getSupabaseAdminClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { isAuthApiError } from "@supabase/supabase-js"
import { doctorNameFields } from "@/lib/utils/names"
import { toWhatsAppNumber } from "@/lib/utils/phone"
import { createInvitationToken, readInvitationToken } from "@/lib/utils/invitation"
import { sendInvitationEmail, sendPasswordRecoveryEmail } from "@/lib/notifications/email"

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"

/** The platform is closed: accounts only exist by invitation from an administrator. */
export async function inviteUser(input: {
  role: "doctor" | "honorarios"
  firstName: string
  lastName: string
  email: string
  phoneNumber: string
}) {
  const requester = await getCurrentDoctor()
  if (requester?.role !== "administrator") return { error: "No autorizado" }
  if (input.role !== "doctor" && input.role !== "honorarios") return { error: "Rol no válido" }

  const name = doctorNameFields(input.firstName, input.lastName)
  if (!name) return { error: "Ingresa nombre y apellido" }
  if (input.role === "doctor" && !toWhatsAppNumber(input.phoneNumber)) {
    return { error: "El teléfono no es válido. Ejemplo: +54 9 11 1234-5678" }
  }
  const email = input.email.trim().toLowerCase()

  const adminSupabase = await getSupabaseAdminClient()
  const { data, error: authError } = await adminSupabase.auth.admin.createUser({
    email,
    email_confirm: true,
    user_metadata: { full_name: name.full_name, must_set_password: true },
  })
  if (authError) {
    console.error("Error creating invited user:", authError)
    return { error: authError.code === "email_exists" ? "Ya existe una cuenta con ese correo" : authError.message }
  }

  const { error: profileError } = await adminSupabase.from("doctors").insert({
    id: data.user.id,
    email,
    ...name,
    role: input.role,
    ...(input.role === "doctor" && { phone_number: input.phoneNumber }),
  })
  if (profileError) {
    console.error("Error creating invited profile:", profileError)
    // Otherwise the email stays taken and the account cannot be created again
    await adminSupabase.auth.admin.deleteUser(data.user.id)
    return { error: profileError.message }
  }

  revalidatePath("/admin/doctors")

  // After "#" so the token never reaches the server logs
  const link = `${SITE_URL}/auth/invitation#${createInvitationToken(data.user.id)}`
  const emailResult = await sendInvitationEmail(email, name.full_name, link)
  return { success: true, emailSent: emailResult.success }
}

/** Logs in whoever opens their invitation, as many times as needed until they create their password. */
export async function startInvitation(token: string): Promise<{ error?: "invalid" | "finished" | "failed" }> {
  const userId = readInvitationToken(token)
  if (!userId) return { error: "invalid" }

  const adminSupabase = await getSupabaseAdminClient()
  const { data, error } = await adminSupabase.auth.admin.getUserById(userId)
  if (error) {
    console.error("Error reading invited user:", error)
    return { error: error.code === "user_not_found" ? "invalid" : "failed" }
  }
  if (data.user.user_metadata.must_set_password !== true) return { error: "finished" }

  const link = await generatePasswordLink(data.user.email!)
  if (!link) return { error: "failed" }
  const supabase = await getSupabaseServerClient()
  const { error: sessionError } = await supabase.auth.verifyOtp({ type: "recovery", token_hash: link.hashed_token })
  if (sessionError) {
    console.error("Error starting invitation session:", sessionError)
    return { error: "failed" }
  }
  return {}
}

async function generatePasswordLink(email: string) {
  const adminSupabase = await getSupabaseAdminClient()
  const { data, error } = await adminSupabase.auth.admin.generateLink({
    type: "recovery",
    email,
    options: {
      redirectTo: `${SITE_URL}/auth/callback?next=/auth/update-password`,
    },
  })
  if (error) console.error("Error generating password link:", error)
  return data?.properties ?? null
}

export async function signIn(email: string, password: string) {
  const supabase = await getSupabaseServerClient()

  const { error } = await supabase.auth.signInWithPassword({
    email,
    password,
  })

  if (error) {
    // Not an answer from Supabase Auth (outage, HTML error page): its message means nothing to the user
    if (!isAuthApiError(error)) {
      console.error("Sign in failed without a valid Supabase response:", error)
      return { error: "No pudimos conectar con el servidor. Espera un momento e intenta nuevamente." }
    }
    return { error: error.code === "invalid_credentials" ? "El correo o la contraseña no son correctos." : error.message }
  }

  revalidatePath("/", "layout")
  return { success: true }
}

export async function signOut() {
  const supabase = await getSupabaseServerClient()
  await supabase.auth.signOut()
  revalidatePath("/", "layout")
  redirect("/login")
}

export async function getCurrentDoctor() {
  const supabase = await getSupabaseServerClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return null
  }

  const { data: doctor, error } = await supabase.from("doctors").select("*").eq("id", user.id).single()

  if (error) {
    console.error("Error fetching doctor profile:", error)
    return null
  }

  return doctor
}

/** Last step of the onboarding: invited accounts have no password until they create one. */
export async function mustSetPassword() {
  const supabase = await getSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  return user?.user_metadata.must_set_password === true
}

export async function forgotPassword(email: string) {
  const link = (await generatePasswordLink(email))?.action_link
  if (!link) {
    return { error: "No se pudo generar el enlace de recuperación. Verifica el correo." }
  }

  const emailResult = await sendPasswordRecoveryEmail(email, link)

  if (!emailResult.success) {
    return { error: "Error al enviar el correo. Intenta nuevamente." }
  }

  return { success: true }
}

export async function updatePassword(password: string) {
  const supabase = await getSupabaseServerClient()

  const { error } = await supabase.auth.updateUser({
    password: password,
  })

  if (error) {
    console.error("Error updating password:", error)
    return { error: error.message }
  }

  revalidatePath("/", "layout")
  return { success: true }
}
