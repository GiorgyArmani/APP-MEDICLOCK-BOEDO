"use client"

import { useEffect, useState } from "react"
import { Pause, Play } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { PhoneFrame } from "@/app/marketing/mockups"
import { useT } from "@/lib/i18n/language-provider"
import { installScreens, type Platform } from "./install-screens"

const FRAME_MS = 2000
const STEPS = [1, 2, 3, 4] as const

/** Four steps to install the app, each with a phone that loops through what to tap. */
export function InstallGuide() {
  const t = useT()
  const [platform, setPlatform] = useState<Platform>("ios")
  const [playing, setPlaying] = useState(false)
  const [tick, setTick] = useState(0)

  useEffect(() => {
    if (/Android/i.test(navigator.userAgent)) setPlatform("android")
    setPlaying(!window.matchMedia("(prefers-reduced-motion: reduce)").matches)
  }, [])

  useEffect(() => {
    if (!playing) return
    const timer = setInterval(() => setTick((n) => n + 1), FRAME_MS)
    return () => clearInterval(timer)
  }, [playing])

  return (
    <main className="w-full max-w-6xl">
      <h1 className="text-balance text-3xl font-bold tracking-tight text-slate-900">{t("install.title")}</h1>
      <p className="mt-2 max-w-xl text-slate-600">{t("install.subtitle")}</p>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <Tabs
          value={platform}
          onValueChange={(value) => {
            setPlatform(value as Platform)
            setTick(0)
          }}
        >
          <TabsList className="h-11">
            <TabsTrigger value="ios" className="px-5">iPhone</TabsTrigger>
            <TabsTrigger value="android" className="px-5">Android</TabsTrigger>
          </TabsList>
        </Tabs>
        <Button variant="ghost" className="h-11" onClick={() => setPlaying(!playing)}>
          {playing ? <Pause aria-hidden /> : <Play aria-hidden />}
          {t(playing ? "install.pause" : "install.play")}
        </Button>
      </div>

      <ol className="mt-8 grid gap-x-6 gap-y-12 sm:grid-cols-2 xl:grid-cols-4">
        {STEPS.map((step) => {
          const frames = installScreens[platform][step - 1]
          const Screen = frames[tick % frames.length]
          return (
            <li key={step} className="flex flex-col items-center gap-5">
              <div className="flex w-full max-w-[300px] flex-1 gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary font-bold text-primary-foreground">
                  {step}
                </span>
                <div>
                  <h2 className="pt-1 font-bold leading-6 text-slate-900">{t(`install.${platform}.title${step}`)}</h2>
                  <p className="text-sm text-slate-600">{t(`install.${platform}.body${step}`)}</p>
                </div>
              </div>
              {/* The text above already says what the animation shows */}
              <div aria-hidden>
                <PhoneFrame>
                  <div className="relative h-[430px] overflow-hidden">
                    <Screen />
                  </div>
                </PhoneFrame>
              </div>
            </li>
          )
        })}
      </ol>

      <section className="mt-12 max-w-2xl">
        <h2 className="text-lg font-bold text-slate-900">{t("install.helpTitle")}</h2>
        <ul className="mt-2 list-disc space-y-2 pl-5 text-sm text-slate-600">
          {platform === "ios" && <li>{t("install.helpIos")}</li>}
          <li>{t("install.helpDenied")}</li>
          <li>{t("install.helpNewPhone")}</li>
        </ul>
      </section>
    </main>
  )
}
