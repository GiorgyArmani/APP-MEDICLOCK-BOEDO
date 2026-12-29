import type { ReactNode } from "react"
import Link from "next/link"
import { AlertTriangle, ChevronDown } from "lucide-react"
import { BrowserFrame, PhoneFrame } from "@/app/marketing/mockups"
import { Tap } from "@/components/install/install-screens"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { cn } from "@/lib/utils"

/* ───────────── Mockup pieces: they only look like the real controls ───────────── */

/** Tap on the edge of its control, so it does not cover the text. "side" is for stacked buttons, where the lower edge touches the next one. */
export function Mark({ at = "right" }: { at?: "right" | "left" | "side" }) {
    return <span className={cn("absolute z-10", { right: "-bottom-2 right-1", left: "-bottom-2 left-1", side: "right-1 top-1/2" }[at])}><Tap /></span>
}

export function MockButton({ children, tap, variant = "primary", className }: { children: ReactNode; tap?: boolean | "left" | "side"; variant?: "primary" | "outline" | "dangerText"; className?: string }) {
    return (
        <span
            className={cn(
                "relative inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-3 py-2 font-semibold [&_svg]:h-3.5 [&_svg]:w-3.5",
                variant === "primary" && "bg-primary text-primary-foreground",
                variant === "outline" && "border border-slate-200 bg-white text-slate-900",
                variant === "dangerText" && "text-red-700",
                className,
            )}
        >
            {children}
            {tap && <Mark at={tap === true ? "right" : tap} />}
        </span>
    )
}

export function MockInput({ children, tap, select, className }: { children: ReactNode; tap?: boolean; select?: boolean; className?: string }) {
    return (
        <span className={cn("relative flex items-center justify-between gap-2 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 tabular-nums text-slate-900", className)}>
            {children}
            {select && <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />}
            {tap && <Mark at={select ? "right" : "left"} />}
        </span>
    )
}

export function MockField({ label, children }: { label: string; children: ReactNode }) {
    return <div className="min-w-0 space-y-1"><p className="font-medium text-slate-700">{label}</p>{children}</div>
}

export function MockCard({ title, children }: { title?: string; children: ReactNode }) {
    return (
        <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
            {title && <p className="text-sm font-semibold text-slate-900">{title}</p>}
            {children}
        </div>
    )
}

export function MockTabs({ items, active, tap }: { items: string[]; active: string; tap?: boolean }) {
    return (
        <div className="flex w-fit max-w-full rounded-md bg-slate-100 p-1">
            {items.map((item) => (
                <span key={item} className={cn("relative rounded px-3 py-1 font-medium", item === active ? "bg-white text-slate-900 shadow-sm" : "text-slate-500")}>
                    {item}
                    {tap && item === active && <Mark />}
                </span>
            ))}
        </div>
    )
}

export function MockAlert({ children, tone = "amber" }: { children: ReactNode; tone?: "amber" | "red" }) {
    return (
        <div className={cn("flex items-start gap-2 rounded-lg border p-3", tone === "red" ? "border-red-200 bg-red-50 text-red-800" : "border-amber-200 bg-amber-50 text-amber-900")}>
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <div>{children}</div>
        </div>
    )
}

export function MockDialog({ title, body, back, action, children }: { title: string; body: string; back: string; action: string; children?: ReactNode }) {
    return (
        <div className="mx-auto max-w-sm space-y-2 rounded-xl bg-white p-5 shadow-xl">
            <p className="text-sm font-semibold text-slate-900">{title}</p>
            <p className="text-slate-600">{body}</p>
            {children}
            <div className="flex flex-wrap justify-end gap-2 pt-2">
                <MockButton variant="outline">{back}</MockButton>
                <MockButton tap>{action}</MockButton>
            </div>
        </div>
    )
}

/* ───────────── Page ───────────── */

export interface Tutorial {
    id: string
    tab: string
    title: string
    intro: string
    /** Screen being explained */
    path: string
    linkLabel: string
    steps: { title: string; body: string; screen: ReactNode; path?: string }[]
}

/** One tab per tutorial. Each step has its text and a mockup, in a browser or, with `phone`, in a phone. */
export function TutorialTabs({ tutorials, phone }: { tutorials: Tutorial[]; phone?: boolean }) {
    return (
        <Tabs defaultValue={tutorials[0].id}>
            <TabsList className="h-auto flex-wrap justify-start gap-1">
                {tutorials.map(({ id, tab }) => <TabsTrigger key={id} value={id} className="min-h-10">{tab}</TabsTrigger>)}
            </TabsList>
            {tutorials.map((tutorial) => (
                <TabsContent key={tutorial.id} value={tutorial.id} className="mt-6">
                    <div className="flex flex-wrap items-end justify-between gap-4">
                        <div className="max-w-2xl">
                            <h2 className="text-2xl font-bold tracking-tight text-slate-900">{tutorial.title}</h2>
                            <p className="mt-1 text-slate-600">{tutorial.intro}</p>
                        </div>
                        <Button asChild variant="outline"><Link href={tutorial.path}>{tutorial.linkLabel}</Link></Button>
                    </div>
                    <ol className={cn("mt-8", phone ? "grid gap-x-6 gap-y-12 sm:grid-cols-2 xl:grid-cols-3" : "space-y-12")}>
                        {tutorial.steps.map((step, i) => (
                            <li
                                key={step.title}
                                className={phone ? "flex flex-col items-center gap-5" : "grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-10"}
                            >
                                <div className={cn("flex gap-3", phone && "w-full max-w-[320px] flex-1")}>
                                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary font-bold text-primary-foreground">{i + 1}</span>
                                    <div>
                                        <h3 className="pt-1 font-bold leading-6 text-slate-900">{step.title}</h3>
                                        <p className="mt-1 text-slate-600">{step.body}</p>
                                    </div>
                                </div>
                                {/* The text already says what the mockup shows */}
                                <div aria-hidden className={cn("select-none", !phone && "max-w-2xl")}>
                                    {phone ? (
                                        <PhoneFrame>
                                            <div className="relative h-[400px] overflow-hidden text-[11px] text-slate-700">{step.screen}</div>
                                        </PhoneFrame>
                                    ) : (
                                        <BrowserFrame url={`www.mediclock.click${step.path ?? tutorial.path}`} className="shadow-sm">
                                            <div className="space-y-3 bg-[#f6f7f9] p-4 text-xs text-slate-700 sm:p-5">{step.screen}</div>
                                        </BrowserFrame>
                                    )}
                                </div>
                            </li>
                        ))}
                    </ol>
                </TabsContent>
            ))}
        </Tabs>
    )
}
