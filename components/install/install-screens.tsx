"use client"

/*
  Phone screens for the install guide. Each step is a list of frames shown in a loop;
  <Tap /> marks where to touch in that frame.
*/

import type { ComponentType, ReactNode } from "react"
import Image from "next/image"
import { BellRing, BookOpen, ChevronLeft, ChevronRight, Copy, Download, EllipsisVertical, MonitorSmartphone, Plus, Share, SquarePlus, Star } from "lucide-react"
import { useT } from "@/lib/i18n/language-provider"
import { cn } from "@/lib/utils"

export type Platform = "ios" | "android"

const SITE = "www.mediclock.click"
const slideUp = "animate-in slide-in-from-bottom duration-500 motion-reduce:animate-none"
const popIn = "animate-in fade-in zoom-in-90 duration-300 motion-reduce:animate-none"

export function Tap() {
  return (
    <span className="absolute left-1/2 top-1/2 z-20 h-9 w-9 -translate-x-1/2 -translate-y-1/2">
      <span className="absolute inset-0 animate-ping rounded-full bg-amber-400/40 motion-reduce:animate-none" />
      <span className="absolute inset-0 rounded-full border-[3px] border-amber-500 bg-amber-300/20" />
    </span>
  )
}

/* ───────────── Browser ───────────── */

function LoginPage() {
  const t = useT()
  return (
    <div className="flex h-full flex-col items-center gap-3 bg-[#f6f7f9] px-5 pt-12">
      <Image src="/logo.svg" alt="" width={48} height={48} className="h-12 w-12" />
      <span className="text-base font-bold text-slate-900">MediClock</span>
      <div className="mt-2 w-full space-y-2.5 rounded-xl border bg-white p-3.5">
        <div className="h-8 rounded-md border bg-slate-50" />
        <div className="h-8 rounded-md border bg-slate-50" />
        <div className="rounded-md bg-primary py-2 text-center text-[11px] font-semibold text-primary-foreground">{t("login.submit")}</div>
      </div>
    </div>
  )
}

function Browser({ platform, url = SITE, tap, loaded = true, children }: {
  platform: Platform
  url?: string
  tap?: "address" | "menu"
  loaded?: boolean
  children?: ReactNode
}) {
  const t = useT()
  const address = (
    <div className="relative flex-1 truncate rounded-full bg-slate-200/80 px-3 py-2 text-center text-[11px] text-slate-700">
      {url || <span className="text-slate-500">{t("install.searchBar")}</span>}
      {tap === "address" && <Tap />}
    </div>
  )
  const page = <div className="min-h-0 flex-1 bg-white">{loaded && <LoginPage />}</div>

  return (
    <div className="flex h-full flex-col">
      {platform === "ios" ? (
        <>
          {page}
          <div className="space-y-2 border-t bg-slate-100 px-3 pb-4 pt-2">
            <div className="flex">{address}</div>
            <div className="flex items-center justify-between px-1 text-primary">
              <ChevronLeft className="h-5 w-5" />
              <ChevronRight className="h-5 w-5 text-slate-300" />
              <span className="relative">
                <Share className="h-5 w-5" />
                {tap === "menu" && <Tap />}
              </span>
              <BookOpen className="h-5 w-5" />
              <Copy className="h-5 w-5" />
            </div>
          </div>
        </>
      ) : (
        <>
          <div className="flex items-center gap-2 border-b bg-slate-100 px-3 py-2">
            {address}
            <span className="relative">
              <EllipsisVertical className="h-5 w-5 text-slate-700" />
              {tap === "menu" && <Tap />}
            </span>
          </div>
          {page}
        </>
      )}
      {children}
    </div>
  )
}

function MenuRow({ icon: Icon, label, highlight, tap }: { icon: ComponentType<{ className?: string }>; label: string; highlight?: boolean; tap?: boolean }) {
  return (
    <div className={cn("relative flex items-center justify-between gap-2 px-3 py-2.5 text-[11px]", highlight ? "bg-blue-50 font-bold text-primary" : "text-slate-700")}>
      {label}
      <Icon className="h-4 w-4 shrink-0" />
      {tap && <Tap />}
    </div>
  )
}

/** Share sheet on iPhone, three-dot menu on Android. */
function MenuOpen({ platform, tap, animate }: { platform: Platform; tap?: boolean; animate?: boolean }) {
  const t = useT()
  return (
    <Browser platform={platform}>
      <div className="absolute inset-0 bg-slate-900/30" />
      {platform === "ios" ? (
        <div className={cn("absolute inset-x-0 bottom-0 rounded-t-2xl bg-slate-100 p-3 pb-6", animate && slideUp)}>
          <div className="flex items-center gap-2 pb-3">
            <Image src="/logo.svg" alt="" width={32} height={32} className="h-8 w-8" />
            <div className="text-[11px]">
              <p className="font-bold text-slate-900">MediClock</p>
              <p className="text-slate-500">{SITE}</p>
            </div>
          </div>
          <div className="divide-y overflow-hidden rounded-xl bg-white">
            <MenuRow icon={Copy} label={t("install.menuCopy")} />
            <MenuRow icon={Star} label={t("install.menuFavorite")} />
            <MenuRow icon={SquarePlus} label={t("install.addIos")} highlight tap={tap} />
          </div>
        </div>
      ) : (
        <div className={cn("absolute right-2 top-2 w-[205px] origin-top-right overflow-hidden rounded-xl bg-white py-1 shadow-xl", animate && popIn)}>
          <MenuRow icon={Plus} label={t("install.menuNewTab")} />
          <MenuRow icon={Star} label={t("install.menuFavorite")} />
          <MenuRow icon={Download} label={t("install.menuDownloads")} />
          <MenuRow icon={MonitorSmartphone} label={t("install.addAndroid")} highlight tap={tap} />
        </div>
      )}
    </Browser>
  )
}

function ConfirmAdd({ platform }: { platform: Platform }) {
  const t = useT()
  const app = (
    <div className="flex items-center gap-3 rounded-xl bg-white p-3">
      <Image src="/apple-touch-icon.png" alt="" width={44} height={44} className="h-11 w-11 rounded-xl" />
      <div className="text-[11px]">
        <p className="font-bold text-slate-900">MediClock</p>
        <p className="text-slate-500">{SITE}</p>
      </div>
    </div>
  )
  return (
    <Browser platform={platform}>
      <div className="absolute inset-0 bg-slate-900/40" />
      {platform === "ios" ? (
        <div className={cn("absolute inset-x-0 bottom-0 top-8 rounded-t-2xl bg-slate-100 p-3", slideUp)}>
          <div className="flex items-center justify-between gap-2 pb-4 text-[11px]">
            <span className="text-primary">{t("install.cancel")}</span>
            <span className="font-bold text-slate-900">{t("install.addIos")}</span>
            <span className="relative font-bold text-primary">
              {t("install.add")}
              <Tap />
            </span>
          </div>
          {app}
        </div>
      ) : (
        <div className={cn("absolute inset-x-4 top-28 rounded-2xl bg-white p-3 shadow-xl", popIn)}>
          <p className="px-3 pt-1 text-sm font-bold text-slate-900">{t("install.installApp")}</p>
          {app}
          <div className="flex justify-end gap-5 px-3 pb-1 text-[11px] font-bold text-primary">
            <span>{t("install.cancel")}</span>
            <span className="relative">
              {t("install.installButton")}
              <Tap />
            </span>
          </div>
        </div>
      )}
    </Browser>
  )
}

/* ───────────── Home screen and app ───────────── */

function HomeScreen({ tap }: { tap?: boolean }) {
  return (
    <div className="grid h-full grid-cols-4 content-start gap-x-4 gap-y-5 bg-slate-700 px-5 pt-8">
      {Array.from({ length: 9 }, (_, i) => (
        <span key={i} className="aspect-square rounded-xl bg-white/20" />
      ))}
      <div className={cn("relative", !tap && "animate-in zoom-in-0 duration-500 motion-reduce:animate-none")}>
        <Image src="/apple-touch-icon.png" alt="" width={44} height={44} className="aspect-square w-full rounded-xl" />
        <span className="absolute left-1/2 top-full mt-1 -translate-x-1/2 text-[9px] font-medium text-white">MediClock</span>
        {tap && <Tap />}
      </div>
    </div>
  )
}

function AppScreen({ tap, enabled, children }: { tap?: boolean; enabled?: boolean; children?: ReactNode }) {
  const t = useT()
  return (
    <div className="h-full bg-slate-50">
      <div className="flex items-center gap-2 bg-sidebar px-4 py-3 text-xs font-semibold text-sidebar-foreground">
        <Image src="/logo.svg" alt="" width={24} height={24} className="h-6 w-6" />
        MediClock
      </div>
      <div className="space-y-3 p-3">
        {!enabled && (
          <div className="space-y-2 rounded-xl border border-blue-200 bg-blue-50 p-3">
            <p className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
              <BellRing className="h-4 w-4 text-primary" />
              {t("reminders.title")}
            </p>
            <p className="text-[10px] text-slate-600">{t("reminders.ask")}</p>
            <div className="relative rounded-lg bg-primary py-2 text-center text-[11px] font-semibold text-primary-foreground">
              {t("reminders.enable")}
              {tap && <Tap />}
            </div>
          </div>
        )}
        <p className="text-xs font-bold text-slate-900">{t("todayShifts.title")}</p>
        <div className="h-20 rounded-xl border bg-white" />
        <div className="h-20 rounded-xl border bg-white" />
      </div>
      {children}
    </div>
  )
}

function PermissionScreen() {
  const t = useT()
  return (
    <AppScreen>
      <div className="absolute inset-0 bg-slate-900/40" />
      <div className={cn("absolute inset-x-5 top-32 rounded-2xl bg-white p-4 text-center shadow-xl", popIn)}>
        <p className="text-xs font-bold text-slate-900">{t("install.permission")}</p>
        <div className="mt-4 grid grid-cols-2 gap-2 text-[11px] font-semibold">
          <span className="rounded-lg bg-slate-100 py-2 text-slate-600">{t("install.deny")}</span>
          <span className="relative rounded-lg bg-blue-50 py-2 text-primary">
            {t("install.allow")}
            <Tap />
          </span>
        </div>
      </div>
    </AppScreen>
  )
}

function NotificationScreen() {
  const t = useT()
  return (
    <AppScreen enabled>
      <div className="absolute inset-x-2 top-2 flex animate-in items-center gap-2.5 rounded-2xl border bg-white p-3 shadow-xl duration-500 slide-in-from-top-20 motion-reduce:animate-none">
        <Image src="/apple-touch-icon.png" alt="" width={32} height={32} className="h-8 w-8 rounded-lg" />
        <div className="text-[10px]">
          <p className="font-bold text-slate-900">{t("install.notifTitle")}</p>
          <p className="text-slate-600">{t("install.notifBody")}</p>
        </div>
      </div>
    </AppScreen>
  )
}

/* ───────────── Steps ───────────── */

const steps = (platform: Platform): ComponentType[][] => [
  [
    () => <Browser platform={platform} url="" loaded={false} tap="address" />,
    () => <Browser platform={platform} loaded={false} />,
    () => <Browser platform={platform} />,
  ],
  [
    () => <Browser platform={platform} tap="menu" />,
    () => <MenuOpen platform={platform} animate />,
  ],
  [
    () => <MenuOpen platform={platform} tap />,
    () => <ConfirmAdd platform={platform} />,
    () => <HomeScreen />,
  ],
  [
    () => <HomeScreen tap />,
    () => <AppScreen tap />,
    () => <PermissionScreen />,
    () => <NotificationScreen />,
  ],
]

export const installScreens: Record<Platform, ComponentType[][]> = { ios: steps("ios"), android: steps("android") }
