"use client"

import { useState } from "react"
import type { Doctor } from "@/lib/supabase/types"
import { Button } from "@/components/ui/button"
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { useT } from "@/lib/i18n/language-provider"
import { cn } from "@/lib/utils"
import { matchesName } from "@/lib/utils/names"
import { Check, ChevronsUpDown } from "lucide-react"

interface DoctorComboboxProps {
    doctors: Pick<Doctor, "id" | "full_name">[]
    value: string
    onChange: (doctorId: string) => void
    /** Adds an option with value "all" */
    allLabel?: string
    id?: string
    className?: string
}

export function DoctorCombobox({ doctors, value, onChange, allLabel, id, className }: DoctorComboboxProps) {
    const t = useT()
    const [open, setOpen] = useState(false)
    const options = [...(allLabel ? [{ id: "all", full_name: allLabel }] : []), ...doctors]
    const selected = options.find((d) => d.id === value)

    return (
        // modal: otherwise the list cannot be scrolled inside a Dialog
        <Popover open={open} onOpenChange={setOpen} modal>
            <PopoverTrigger asChild>
                <Button
                    id={id}
                    type="button"
                    variant="outline"
                    role="combobox"
                    aria-expanded={open}
                    className={cn("w-full justify-between bg-white font-normal", !selected && "text-muted-foreground", className)}
                >
                    <span className="truncate">{selected?.full_name ?? t("common.selectDoctor")}</span>
                    <ChevronsUpDown className="h-4 w-4 shrink-0 opacity-50" aria-hidden />
                </Button>
            </PopoverTrigger>
            <PopoverContent className="w-(--radix-popover-trigger-width) min-w-64 p-0" align="start">
                <Command filter={(_, search, keywords) => (matchesName(keywords?.join(" ") ?? "", search) ? 1 : 0)}>
                    <CommandInput placeholder={t("common.searchDoctor")} />
                    <CommandList>
                        <CommandEmpty>{t("common.noDoctorsFound")}</CommandEmpty>
                        {options.map((doctor) => (
                            <CommandItem
                                key={doctor.id}
                                value={doctor.id}
                                keywords={[doctor.full_name]}
                                onSelect={() => {
                                    onChange(doctor.id)
                                    setOpen(false)
                                }}
                            >
                                <Check className={cn("h-4 w-4", doctor.id !== value && "opacity-0")} aria-hidden />
                                {doctor.full_name}
                            </CommandItem>
                        ))}
                    </CommandList>
                </Command>
            </PopoverContent>
        </Popover>
    )
}
