"use client"

import { useState } from "react"
import Link from "next/link"
import { startInvitation } from "@/lib/actions/auth"
import { AuthShell } from "@/components/auth/auth-shell"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { useT } from "@/lib/i18n/language-provider"

/** First step of the onboarding, and the way back for whoever left it halfway. */
export default function InvitationPage() {
  const t = useT()
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<"invalid" | "finished" | "failed" | null>(null)

  async function start() {
    setIsLoading(true)
    setError(null)
    const result = await startInvitation(window.location.hash.slice(1)).catch(() => ({ error: "failed" as const }))
    if (result.error) {
      setError(result.error)
      setIsLoading(false)
      return
    }
    // Home sends each role to its panel, which asks for the pending steps
    window.location.replace("/")
  }

  return (
    <AuthShell>
      <Card className="w-full max-w-md">
        <CardHeader className="space-y-1">
          <CardTitle className="text-2xl font-bold text-center">{t("invitation.title")}</CardTitle>
          <CardDescription className="text-center">{t("invitation.subtitle")}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {error && (
            <p role="alert" className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-600">{t(`invitation.${error}`)}</p>
          )}
          {error === "invalid" ? (
            <Button asChild className="w-full"><Link href="/forgot-password">{t("invitation.requestLink")}</Link></Button>
          ) : error === "finished" ? (
            <Button asChild className="w-full"><Link href="/login">{t("common.login")}</Link></Button>
          ) : (
            <Button className="w-full" onClick={start} disabled={isLoading}>
              {isLoading ? t("common.loading") : t("invitation.start")}
            </Button>
          )}
        </CardContent>
      </Card>
    </AuthShell>
  )
}
