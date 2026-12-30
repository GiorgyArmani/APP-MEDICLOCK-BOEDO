"use client"

import { useEffect, useRef, useState } from "react"
import { useT } from "@/lib/i18n/language-provider"
import type { DoctorDocument } from "@/lib/utils/documents"

/** Shows an uploaded document inside the app: photos as they are, PDFs drawn page by page. */
export function DocumentViewer({ document, title }: { document: DoctorDocument; title: string }) {
    const t = useT()
    const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading")
    const isImage = document.mimeType.startsWith("image/")

    return (
        // Scrolls on its own so the close and back buttons stay in view
        <div tabIndex={0} role="group" aria-label={title} className="max-h-[70dvh] min-h-40 overflow-y-auto">
            {status === "loading" && <p role="status" className="py-6 text-center text-slate-500">{t("documents.opening")}</p>}
            {status === "failed" && (
                <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                    {t("documents.openFailed")}{" "}
                    <a href={document.downloadUrl} className="font-semibold underline">{t("documents.download")}</a>
                </p>
            )}
            {status !== "failed" &&
                (isImage ? (
                    <img
                        src={document.viewUrl}
                        alt={title}
                        className="mx-auto h-auto max-w-full rounded-lg border"
                        onLoad={() => setStatus("ready")}
                        onError={() => setStatus("failed")}
                    />
                ) : (
                    <PdfPages url={document.viewUrl} title={title} onReady={() => setStatus("ready")} onError={() => setStatus("failed")} />
                ))}
        </div>
    )
}

/** Phones do not show PDFs in an iframe: Android shows nothing and iPhone only the first page. */
function PdfPages({ url, title, onReady, onError }: { url: string; title: string; onReady: () => void; onError: () => void }) {
    const container = useRef<HTMLDivElement>(null)
    const callbacks = useRef({ onReady, onError })

    useEffect(() => {
        const target = container.current
        if (!target) return
        let cancelled = false
        let destroy: (() => Promise<void>) | undefined

        const draw = async () => {
            // The legacy build also runs on the older iPhones the app supports
            const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs")
            if (cancelled) return
            pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url).toString()
            const task = pdfjs.getDocument({ url })
            destroy = () => task.destroy()
            const pdf = await task.promise
            // shortcut: draws every page, load them on scroll if long files (30+ pages) become common
            for (let number = 1; number <= pdf.numPages && !cancelled; number++) {
                const page = await pdf.getPage(number)
                const width = target.clientWidth * Math.min(window.devicePixelRatio || 1, 2)
                const viewport = page.getViewport({ scale: width / page.getViewport({ scale: 1 }).width })
                const canvas = window.document.createElement("canvas")
                canvas.width = viewport.width
                canvas.height = viewport.height
                canvas.className = "block h-auto w-full rounded-lg border bg-white"
                canvas.setAttribute("role", "img")
                canvas.setAttribute("aria-label", `${title}, ${number}/${pdf.numPages}`)
                const canvasContext = canvas.getContext("2d")
                if (!canvasContext) throw new Error("Canvas is not available")
                await page.render({ canvasContext, viewport }).promise
                if (cancelled) return
                target.append(canvas)
                if (number === 1) callbacks.current.onReady()
            }
        }
        draw().catch((error) => {
            if (cancelled) return
            console.error("Error opening PDF:", error)
            callbacks.current.onError()
        })

        return () => {
            cancelled = true
            target.replaceChildren()
            destroy?.().catch(() => {})
        }
    }, [url, title])

    return <div ref={container} className="space-y-3" />
}
