"use client"

import { useEffect, useState, useTransition } from "react"
import Link from "next/link"
import { savePushSubscription } from "@/lib/actions/push"
import { Button } from "@/components/ui/button"
import { useT } from "@/lib/i18n/language-provider"
import { BellRing } from "lucide-react"
import { toast } from "sonner"

const PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY

/** Asks to turn on the check-in and check-out reminders. Disappears once this device has them. */
export function RemindersCard() {
    const t = useT()
    const [state, setState] = useState<"hidden" | "ask" | "denied" | "install">("hidden")
    const [isPending, startTransition] = useTransition()

    useEffect(() => {
        if (!PUBLIC_KEY) return
        // iPhone only offers push to apps added to the home screen
        if (!("PushManager" in window)) {
            if (/iPhone|iPad/.test(navigator.userAgent)) setState("install")
            return
        }
        const check = async () => {
            const registration = await navigator.serviceWorker.register("/sw.js")
            const subscription = await registration.pushManager.getSubscription()
            if (!subscription) {
                setState(Notification.permission === "denied" ? "denied" : "ask")
                return
            }
            // Saved on every visit: on a shared phone it follows whoever is logged in
            const saved = await savePushSubscription(subscription.toJSON(), false)
            if (saved.error) setState("ask")
        }
        check().catch((error) => console.error("Error checking reminders:", error))
    }, [])

    const handleEnable = () =>
        startTransition(async () => {
            try {
                if ((await Notification.requestPermission()) !== "granted") {
                    setState(Notification.permission === "denied" ? "denied" : "ask")
                    return
                }
                const registration = await navigator.serviceWorker.ready
                const subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: PUBLIC_KEY })
                const saved = await savePushSubscription(subscription.toJSON(), true)
                if (saved.error) {
                    toast.error(`Error: ${saved.error}`)
                    return
                }
                toast.success(t("reminders.toastOn"))
                setState("hidden")
            } catch (error) {
                console.error("Error enabling reminders:", error)
                toast.error(t("reminders.toastError"))
            }
        })

    if (state === "hidden") return null

    return (
        <section className="flex flex-col gap-4 rounded-2xl border border-blue-200 bg-blue-50 p-4 sm:flex-row sm:items-center">
            <BellRing className="h-6 w-6 shrink-0 text-primary" aria-hidden />
            <div className="flex-1">
                <h2 className="font-bold text-slate-900">{t("reminders.title")}</h2>
                <p className="text-sm text-slate-600">{t(`reminders.${state}`)}</p>
            </div>
            {state === "ask" && (
                <Button className="h-11 rounded-xl" onClick={handleEnable} disabled={isPending}>{t("reminders.enable")}</Button>
            )}
            {state === "install" && (
                <Button asChild className="h-11 rounded-xl"><Link href="/instalar">{t("reminders.howTo")}</Link></Button>
            )}
        </section>
    )
}
