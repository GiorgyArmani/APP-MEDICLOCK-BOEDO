"use client"

import { useState } from "react"
import Link from "next/link"
import type { Doctor } from "@/lib/supabase/types"
import { DoctorDocumentsDialog } from "@/components/doctor-documents-dialog"
import { DoctorProfileDialog } from "@/components/doctor-profile-dialog"
import { UserAvatar } from "@/components/layout/user-avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { matchesName } from "@/lib/utils/names"
import { Search } from "lucide-react"

export function HonorariosDoctorsList({ doctors }: { doctors: Doctor[] }) {
    const [search, setSearch] = useState("")
    const visible = doctors.filter((d) => matchesName(d.full_name, search))

    return (
        <div className="space-y-4">
            <div className="relative max-w-md">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
                <Input
                    type="search"
                    aria-label="Buscar médico"
                    placeholder="Buscar por nombre o apellido…"
                    className="bg-white pl-9"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                />
            </div>
            <Card className="overflow-hidden py-0">
                <Table className="max-md:block">
                    <TableHeader className="max-md:hidden">
                        <TableRow>
                            <TableHead className="pl-5">Médico</TableHead>
                            <TableHead><span className="sr-only">Acciones</span></TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody className="max-md:block">
                        {visible.length === 0 && (
                            <TableRow><TableCell colSpan={2} className="py-8 text-center text-slate-500">No se encontraron médicos</TableCell></TableRow>
                        )}
                        {visible.map((doctor) => {
                            return (
                                <TableRow key={doctor.id} className="max-md:block max-md:py-2">
                                    <TableCell className="pl-5 max-md:block max-md:px-4">
                                        <div className="flex items-center gap-3">
                                            <UserAvatar name={doctor.full_name} className="h-8 w-8" />
                                            <div className="min-w-0 whitespace-normal break-words">
                                                <p className="font-semibold text-slate-900">{doctor.full_name}</p>
                                                <p className="text-xs text-slate-500">{doctor.email}</p>
                                            </div>
                                            {!doctor.last_name && <Badge className="border-amber-200 bg-amber-100 text-amber-800">Falta apellido</Badge>}
                                        </div>
                                    </TableCell>
                                    <TableCell className="pr-5 max-md:block max-md:px-4">
                                        <div className="flex flex-wrap gap-2 md:justify-end">
                                            <DoctorDocumentsDialog doctor={doctor} />
                                            <DoctorProfileDialog doctor={doctor} />
                                            <Button asChild size="sm"><Link href={`/honorarios/liquidation?doctor=${doctor.id}`}>Liquidar</Link></Button>
                                        </div>
                                    </TableCell>
                                </TableRow>
                            )
                        })}
                    </TableBody>
                </Table>
            </Card>
        </div>
    )
}
