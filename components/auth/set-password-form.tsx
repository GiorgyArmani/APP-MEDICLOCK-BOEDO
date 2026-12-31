"use client"

import { useState } from "react"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useT } from "@/lib/i18n/language-provider"

/** Password step of the onboarding: from here on the account is active. */
export function SetPasswordForm() {
  const t = useT()
  const [password, setPassword] = useState("")
  const [repeated, setRepeated] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (password.length < 8) return setError(t("setPassword.tooShort"))
    if (password !== repeated) return setError(t("setPassword.doNotMatch"))

    setError(null)
    setIsSaving(true)
    const { error } = await createClient().auth.updateUser({ password, data: { must_set_password: false } })
    if (error) {
      setError(error.message)
      setIsSaving(false)
      return
    }
    window.location.replace("/onboarding?step=done")
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="password">{t("common.password")}</Label>
        <Input id="password" type="password" autoComplete="new-password" className="h-11 bg-white" value={password} onChange={(e) => setPassword(e.target.value)} aria-describedby="password-hint" required />
        <p id="password-hint" className="text-sm text-slate-600">{t("setPassword.hint")}</p>
      </div>
      <div className="space-y-2">
        <Label htmlFor="repeated">{t("setPassword.repeatPassword")}</Label>
        <Input id="repeated" type="password" autoComplete="new-password" className="h-11 bg-white" value={repeated} onChange={(e) => setRepeated(e.target.value)} required />
      </div>
      {error && <p role="alert" className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-600">{error}</p>}
      <Button type="submit" className="h-12 w-full text-base" disabled={isSaving}>
        {isSaving ? t("setPassword.submitting") : t("setPassword.submit")}
      </Button>
    </form>
  )
}
