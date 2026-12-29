import type { Metadata } from "next"
import { AuthShell } from "@/components/auth/auth-shell"
import { InstallGuide } from "@/components/install/install-guide"

export const metadata: Metadata = {
  title: "Instala MediClock en tu celular",
  description: "Cuatro pasos para tener MediClock en tu pantalla de inicio y recibir recordatorios de guardia.",
}

export default function InstallPage() {
  return (
    <AuthShell className="items-start pb-12">
      <InstallGuide />
    </AuthShell>
  )
}
