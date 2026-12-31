import { getCurrentDoctor, mustSetPassword } from "@/lib/actions/auth"
import { mustUploadDocuments } from "@/lib/actions/documents"
import { DocumentsSection } from "@/components/dashboard/documents-section"
import { redirect } from "next/navigation"
import { AppSidebar } from "@/components/layout/app-sidebar"
import { AppHeader } from "@/components/layout/app-header"
import { SidebarProvider } from "@/contexts/sidebar-context"
import { SidebarLayoutContent } from "@/components/layout/sidebar-layout-content"

export default async function DashboardLayout({
    children,
}: {
    children: React.ReactNode
}) {
    const doctor = await getCurrentDoctor()

    if (!doctor) {
        redirect("/login")
    }

    if (doctor.role === "honorarios") {
        redirect("/honorarios")
    }

    const mustUpload = await mustUploadDocuments()
    if (!mustUpload && (await mustSetPassword())) {
        redirect("/auth/set-password")
    }

    return (
        <SidebarProvider>
            <div className="flex min-h-screen">
                <AppSidebar doctor={doctor} />
                <SidebarLayoutContent doctor={doctor}>
                    {mustUpload ? <DocumentsSection doctorId={doctor.id} required /> : children}
                </SidebarLayoutContent>
            </div>
        </SidebarProvider>
    )
}

