import { T } from "@/components/i18n/t"
import { ShiftClosing } from "@/components/dashboard/shift-closing"
import { getShiftsToClose } from "@/lib/actions/admissions"

export default async function ClosingPage() {
    const { shifts, error } = await getShiftsToClose()

    return (
        <main className="container mx-auto space-y-6 px-4 py-8 sm:px-6">
            <div>
                <h1 className="text-3xl font-extrabold tracking-tight text-slate-900"><T k="closing.title" /></h1>
                <p className="text-slate-600"><T k="closing.subtitle" /></p>
            </div>
            <ShiftClosing shifts={shifts} loadFailed={!!error} />
        </main>
    )
}
