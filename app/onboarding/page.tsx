import { redirect } from "next/navigation"
import Link from "next/link"
import { AuthShell } from "@/components/auth/auth-shell"
import { SetPasswordForm } from "@/components/auth/set-password-form"
import { DocumentUploader } from "@/components/dashboard/document-uploader"
import { T } from "@/components/i18n/t"
import { Button } from "@/components/ui/button"
import { getCurrentDoctor, mustSetPassword, signOut } from "@/lib/actions/auth"
import { getDoctorDocuments, mustUploadDocuments } from "@/lib/actions/documents"
import { DOCUMENT_KINDS } from "@/lib/utils/documents"
import { cn } from "@/lib/utils"

/** Everything a new account does before its panel: documents (doctors only), the password and where to start. */
export default async function OnboardingPage({ searchParams }: { searchParams: Promise<{ step?: string }> }) {
  const doctor = await getCurrentDoctor()
  if (!doctor) redirect("/login")

  const [needsDocuments, needsPassword] = await Promise.all([mustUploadDocuments(), mustSetPassword()])
  const { step: requested } = await searchParams
  const finished = !needsDocuments && !needsPassword
  if (finished && requested !== "done") redirect("/")

  const isDoctor = doctor.role === "doctor"
  // Whoever already has a password only owes the documents
  const steps = [
    ...(isDoctor ? (["documents"] as const) : []),
    ...(needsPassword || finished ? (["password", "done"] as const) : []),
  ]
  const current = finished ? "done" : isDoctor && (needsDocuments || requested !== "password") ? "documents" : "password"
  const home = isDoctor ? "/dashboard" : "/honorarios"
  const position = steps.indexOf(current)

  return (
    <AuthShell className="items-start pb-12 pt-24 sm:pt-28">
      <main className={cn("w-full", current === "documents" ? "max-w-3xl" : "max-w-md")}>
        {steps.length > 1 && (
          <ol className="mb-8 flex gap-3">
            {steps.map((step, i) => (
              <li
                key={step}
                aria-current={i === position ? "step" : undefined}
                className={cn(
                  "flex-1 border-t-4 pt-2 text-sm",
                  i <= position ? "border-primary font-semibold text-slate-900" : "border-slate-300 text-slate-600",
                )}
              >
                {i + 1}. <T k={`onboarding.${step}Step`} />
              </li>
            ))}
          </ol>
        )}
        {current === "documents" ? (
          <DocumentsStep doctorId={doctor.id} firstName={doctor.first_name ?? doctor.full_name} />
        ) : current === "done" ? (
          <>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900"><T k="onboarding.doneTitle" /></h1>
            <p className="mb-6 mt-2 text-slate-600"><T k="onboarding.doneIntro" /></p>
            <Button asChild className="h-12 w-full text-base"><Link href={`${home}/tutorials`}><T k="onboarding.toTutorials" /></Link></Button>
            <Button asChild variant="outline" className="mt-3 h-12 w-full text-base"><Link href={home}><T k="onboarding.toPanel" /></Link></Button>
          </>
        ) : (
          <>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900"><T k="setPassword.title" /></h1>
            <p className="mb-6 mt-2 text-slate-600"><T k="onboarding.passwordIntro" vars={{ email: doctor.email }} /></p>
            <SetPasswordForm />
            {isDoctor && (
              <Button asChild variant="ghost" className="mt-2 h-11 w-full"><Link href="/onboarding"><T k="onboarding.back" /></Link></Button>
            )}
          </>
        )}
        {!finished && (
          <form action={signOut} className="mt-8 border-t border-slate-200 pt-4 text-center">
            <Button type="submit" variant="link" className="h-11 text-slate-600"><T k="onboarding.later" /></Button>
          </form>
        )}
      </main>
    </AuthShell>
  )
}

async function DocumentsStep({ doctorId, firstName }: { doctorId: string; firstName: string }) {
  const { documents, error } = await getDoctorDocuments(doctorId)
  const missing = DOCUMENT_KINDS.length - documents.length

  return (
    <>
      <h1 className="text-3xl font-extrabold tracking-tight text-slate-900"><T k="onboarding.documentsTitle" vars={{ name: firstName }} /></h1>
      <p className="mb-6 mt-2 text-slate-600"><T k="documents.subtitle" /></p>
      {error ? (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"><T k="documents.loadFailed" /></p>
      ) : (
        <>
          <DocumentUploader documents={documents} />
          {missing > 0 ? (
            <Button disabled className="mt-6 h-12 w-full text-base"><T k="onboarding.missing" vars={{ done: documents.length, total: DOCUMENT_KINDS.length }} /></Button>
          ) : (
            <Button asChild className="mt-6 h-12 w-full text-base"><Link href="/onboarding?step=password"><T k="onboarding.continue" /></Link></Button>
          )}
        </>
      )}
    </>
  )
}
