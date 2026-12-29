import { Tutorials } from "@/components/honorarios/tutorials"

export default function TutorialsPage() {
    return (
        <main className="container mx-auto space-y-6 px-4 py-8">
            <div>
                <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">Tutoriales</h1>
                <p className="mt-1.5 text-slate-600">Cómo hacer cada tarea, paso a paso. El círculo amarillo marca dónde tocar. Los nombres y montos son de ejemplo.</p>
            </div>
            <Tutorials />
        </main>
    )
}
