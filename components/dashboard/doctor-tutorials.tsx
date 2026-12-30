"use client"

import type { ReactNode } from "react"
import Image from "next/image"
import { ArrowRightLeft, CheckCircle2, Clock, Lock, Plus, Trash2, Upload, XCircle } from "lucide-react"
import { MockButton, MockCard, MockDialog, MockField, MockInput, MockTabs, TutorialTabs, type Tutorial } from "@/components/tutorials/tutorials"
import { intlLocales } from "@/lib/i18n/config"
import { useLanguage } from "@/lib/i18n/language-provider"
import { cn } from "@/lib/utils"

const EXAMPLE_DATE = new Date("2026-12-14T00:00:00")

/** Phone screen with the app bar and, on top, an optional dialog */
function Screen({ title, dialog, children }: { title: string; dialog?: ReactNode; children?: ReactNode }) {
    return (
        <div className="h-full bg-[#f6f7f9]">
            <div className="flex items-center gap-2 bg-sidebar px-4 py-3 text-xs font-semibold text-sidebar-foreground">
                <Image src="/logo.svg" alt="" width={24} height={24} className="h-6 w-6" />
                MediClock
            </div>
            <div className="space-y-3 p-3">
                <p className="text-sm font-bold text-slate-900">{title}</p>
                {children}
            </div>
            {dialog && <div className="absolute inset-0 z-10 flex items-center bg-slate-900/40 p-3">{dialog}</div>}
        </div>
    )
}

export function DoctorTutorials() {
    const { t, locale } = useLanguage()
    const doctor = t("doctorTutorials.exampleDoctor")
    const patient = t("doctorTutorials.examplePatient")
    const date = EXAMPLE_DATE.toLocaleDateString(intlLocales[locale], { weekday: "long", day: "numeric", month: "long" })
    const list = t("dashboardHome.shiftsListHeading")

    const shift = (status: "new" | "free" | "confirmed", actions?: ReactNode) => (
        <MockCard>
            <div>
                <p className="flex flex-wrap items-center gap-2 text-xs font-bold text-slate-900">
                    Consultorio A 8-14
                    <span
                        className={cn(
                            "rounded-md px-1.5 py-0.5 text-[10px] font-medium",
                            { new: "bg-blue-100 text-blue-800", free: "bg-cyan-100 text-cyan-800", confirmed: "bg-emerald-100 text-emerald-800" }[status],
                        )}
                    >
                        {t(({ new: "shift.statusNew", free: "shift.statusFree", confirmed: "shift.statusConfirmed" } as const)[status])}
                    </span>
                </p>
                <p className="mt-1 text-slate-600 first-letter:uppercase">{date}</p>
            </div>
            {actions && <div className="flex flex-col gap-2.5">{actions}</div>}
        </MockCard>
    )
    const tabs = (active: "tabNew" | "tabFree" | "tabConfirmed", tap?: boolean) => (
        <MockTabs items={[t("shiftsList.tabNew"), t("shiftsList.tabFree"), t("shiftsList.tabConfirmed")]} active={t(`shiftsList.${active}`)} tap={tap} />
    )
    const confirmAction = (tap?: "side") => <MockButton tap={tap} className="bg-emerald-600"><CheckCircle2 />{t("shift.confirm")}</MockButton>
    const rejectAction = (tap?: "side") => <MockButton tap={tap} className="bg-red-600"><XCircle />{t("shift.rejectRelease")}</MockButton>
    const transferAction = (tap?: "side") => <MockButton tap={tap} variant="outline"><ArrowRightLeft />{t("shift.transfer")}</MockButton>
    const admission = (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 px-2.5 py-2">
            <p><span className="font-semibold text-slate-900">{patient}</span><span className="block text-slate-500">12345678 · {t("closing.originDerivacion")}</span></p>
            <Trash2 className="h-4 w-4 shrink-0 text-red-600" />
        </div>
    )
    const closeCard = (tap?: boolean) => (
        <MockCard title="Consultorio A 8-14">
            <p className="font-semibold">{t("closing.admissions")} (1)</p>
            {admission}
            <MockButton tap={tap} className="w-full"><Lock />{t("closing.close")}</MockButton>
        </MockCard>
    )

    const tutorials: Tutorial[] = [
        {
            id: "respond",
            tab: t("doctorTutorials.respond.tab"),
            title: t("doctorTutorials.respond.title"),
            intro: t("doctorTutorials.respond.intro"),
            path: "/dashboard",
            linkLabel: t("doctorTutorials.respond.link"),
            steps: [
                {
                    title: t("doctorTutorials.respond.title1"),
                    body: t("doctorTutorials.respond.body1"),
                    screen: <Screen title={list}>{tabs("tabNew", true)}{shift("new")}</Screen>,
                },
                {
                    title: t("doctorTutorials.respond.title2"),
                    body: t("doctorTutorials.respond.body2"),
                    screen: <Screen title={list}>{tabs("tabNew")}{shift("new", <>{confirmAction("side")}{rejectAction()}{transferAction()}</>)}</Screen>,
                },
                {
                    title: t("doctorTutorials.respond.title3"),
                    body: t("doctorTutorials.respond.body3"),
                    screen: <Screen title={list}>{tabs("tabNew")}{shift("new", <>{confirmAction()}{rejectAction("side")}{transferAction()}</>)}</Screen>,
                },
            ],
        },
        {
            id: "take",
            tab: t("doctorTutorials.take.tab"),
            title: t("doctorTutorials.take.title"),
            intro: t("doctorTutorials.take.intro"),
            path: "/dashboard",
            linkLabel: t("doctorTutorials.take.link"),
            steps: [
                {
                    title: t("doctorTutorials.take.title1"),
                    body: t("doctorTutorials.take.body1"),
                    screen: <Screen title={list}>{tabs("tabFree")}{shift("free", <MockButton tap className="bg-cyan-600"><CheckCircle2 />{t("shift.acceptShift")}</MockButton>)}</Screen>,
                },
                {
                    title: t("doctorTutorials.take.title2"),
                    body: t("doctorTutorials.take.body2"),
                    screen: (
                        <Screen title={list} dialog={<MockDialog title={t("shift.acceptTitle")} body={t("shift.acceptDesc")} back={t("shift.back")} action={t("shift.acceptShift")} />}>
                            {tabs("tabFree")}{shift("free")}
                        </Screen>
                    ),
                },
            ],
        },
        {
            id: "clock",
            tab: t("doctorTutorials.clock.tab"),
            title: t("doctorTutorials.clock.title"),
            intro: t("doctorTutorials.clock.intro"),
            path: "/dashboard",
            linkLabel: t("doctorTutorials.clock.link"),
            steps: [
                {
                    title: t("doctorTutorials.clock.title1"),
                    body: t("doctorTutorials.clock.body1"),
                    screen: <Screen title={t("todayShifts.title")}>{shift("confirmed", <MockButton tap className="bg-emerald-600"><Clock />{t("shift.checkin")}</MockButton>)}</Screen>,
                },
                {
                    title: t("doctorTutorials.clock.title2"),
                    body: t("doctorTutorials.clock.body2"),
                    screen: (
                        <Screen title={t("todayShifts.title")}>
                            {shift("confirmed", (
                                <>
                                    <p className="rounded-lg bg-emerald-50 p-2 text-center font-semibold text-emerald-800">{t("shift.clockInLabel")} 08:02</p>
                                    <MockButton tap><Clock />{t("shift.checkout")}</MockButton>
                                </>
                            ))}
                        </Screen>
                    ),
                },
                {
                    title: t("doctorTutorials.clock.title3"),
                    body: t("doctorTutorials.clock.body3"),
                    screen: (
                        <Screen title={list}>
                            {tabs("tabConfirmed")}
                            {shift("confirmed", (
                                <>
                                    <MockField label={t("shift.myNotes")}><MockInput>{t("doctorTutorials.exampleNote")}</MockInput></MockField>
                                    <MockButton tap variant="outline">{t("shift.saveNotes")}</MockButton>
                                </>
                            ))}
                        </Screen>
                    ),
                },
            ],
        },
        {
            id: "close",
            tab: t("doctorTutorials.close.tab"),
            title: t("doctorTutorials.close.title"),
            intro: t("doctorTutorials.close.intro"),
            path: "/dashboard/closing",
            linkLabel: t("doctorTutorials.close.link"),
            steps: [
                {
                    title: t("doctorTutorials.close.title1"),
                    body: t("doctorTutorials.close.body1"),
                    screen: (
                        <Screen title={t("closing.title")}>
                            <MockCard>
                                <MockField label={t("closing.patient")}><MockInput>{patient}</MockInput></MockField>
                                <MockField label={t("closing.document")}><MockInput>12345678</MockInput></MockField>
                                <MockField label={t("closing.origin")}><MockInput select>{t("closing.originDerivacion")}</MockInput></MockField>
                                <MockButton variant="outline" tap className="w-full"><Plus />{t("closing.add")}</MockButton>
                            </MockCard>
                        </Screen>
                    ),
                },
                {
                    title: t("doctorTutorials.close.title2"),
                    body: t("doctorTutorials.close.body2"),
                    screen: <Screen title={t("closing.title")}>{closeCard(true)}</Screen>,
                },
                {
                    title: t("doctorTutorials.close.title3"),
                    body: t("doctorTutorials.close.body3"),
                    screen: (
                        <Screen
                            title={t("closing.title")}
                            dialog={<MockDialog title={t("closing.closeTitle")} body={t("closing.closeDesc", { count: 1 })} back={t("shift.back")} action={t("closing.close")} />}
                        >
                            {closeCard()}
                        </Screen>
                    ),
                },
            ],
        },
        {
            id: "transfer",
            tab: t("doctorTutorials.transfer.tab"),
            title: t("doctorTutorials.transfer.title"),
            intro: t("doctorTutorials.transfer.intro"),
            path: "/dashboard",
            linkLabel: t("doctorTutorials.transfer.link"),
            steps: [
                {
                    title: t("doctorTutorials.transfer.title1"),
                    body: t("doctorTutorials.transfer.body1"),
                    screen: <Screen title={list}>{tabs("tabNew")}{shift("new", <>{confirmAction()}{rejectAction()}{transferAction("side")}</>)}</Screen>,
                },
                {
                    title: t("doctorTutorials.transfer.title2"),
                    body: t("doctorTutorials.transfer.body2"),
                    screen: (
                        <Screen
                            title={list}
                            dialog={
                                <MockDialog title={t("shift.transferTitle")} body={t("shift.transferDesc")} back={t("common.cancel")} action={t("shift.transferNext")}>
                                    <MockField label={t("shift.transferTo")}><MockInput select>{doctor}</MockInput></MockField>
                                </MockDialog>
                            }
                        >
                            {tabs("tabNew")}{shift("new")}
                        </Screen>
                    ),
                },
                {
                    title: t("doctorTutorials.transfer.title3"),
                    body: t("doctorTutorials.transfer.body3"),
                    screen: (
                        <Screen title={list}>
                            {tabs("tabConfirmed")}
                            {shift("confirmed", <><MockButton tap="side" variant="outline" className="border-orange-300 text-orange-700"><XCircle />{t("shift.cancelShift")}</MockButton>{transferAction()}</>)}
                        </Screen>
                    ),
                },
            ],
        },
        {
            id: "availability",
            tab: t("doctorTutorials.availability.tab"),
            title: t("doctorTutorials.availability.title"),
            intro: t("doctorTutorials.availability.intro"),
            path: "/dashboard/availability",
            linkLabel: t("doctorTutorials.availability.link"),
            // The real availability screen is only in Spanish
            steps: [
                {
                    title: t("doctorTutorials.availability.title1"),
                    body: t("doctorTutorials.availability.body1"),
                    screen: (
                        <Screen title={t("availabilityPage.title")}>
                            {["Lunes", "Martes", "Miércoles"].map((day, i) => (
                                <MockCard key={day}>
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="font-bold text-slate-900">{day}</span>
                                        <MockButton variant="outline" tap={i === 0}><Plus />Agregar</MockButton>
                                    </div>
                                </MockCard>
                            ))}
                        </Screen>
                    ),
                },
                {
                    title: t("doctorTutorials.availability.title2"),
                    body: t("doctorTutorials.availability.body2"),
                    screen: (
                        <Screen
                            title={t("availabilityPage.title")}
                            dialog={
                                <MockDialog title="Agregar Disponibilidad - Lunes" body="Configura el horario en el que estás disponible para guardias" back="Cancelar" action="Guardar">
                                    <div className="grid grid-cols-2 gap-2">
                                        <MockField label="Hora Inicio"><MockInput>08:00</MockInput></MockField>
                                        <MockField label="Hora Fin"><MockInput>14:00</MockInput></MockField>
                                    </div>
                                </MockDialog>
                            }
                        />
                    ),
                },
            ],
        },
        {
            id: "documents",
            tab: t("doctorTutorials.documents.tab"),
            title: t("doctorTutorials.documents.title"),
            intro: t("doctorTutorials.documents.intro"),
            path: "/dashboard/profile",
            linkLabel: t("doctorTutorials.documents.link"),
            steps: [
                {
                    title: t("doctorTutorials.documents.title1"),
                    body: t("doctorTutorials.documents.body1"),
                    screen: (
                        <Screen title={t("documents.title")}>
                            {(["dni", "matricula", "titulo", "cv"] as const).map((kind, i) => (
                                <MockCard key={kind}>
                                    <MockField label={t(`documents.${kind}`)}><MockButton tap={i === 0} className="w-full"><Upload />{t("documents.choose")}</MockButton></MockField>
                                </MockCard>
                            ))}
                        </Screen>
                    ),
                },
            ],
        },
    ]

    return <TutorialTabs tutorials={tutorials} phone />
}
