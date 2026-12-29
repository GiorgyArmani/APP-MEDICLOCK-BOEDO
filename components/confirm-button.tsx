"use client"

import type { ComponentProps } from "react"
import { Button, buttonVariants } from "@/components/ui/button"
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { useT } from "@/lib/i18n/language-provider"

interface ConfirmButtonProps extends Omit<ComponentProps<typeof Button>, "onClick" | "title"> {
    title: string
    description: string
    confirmLabel: string
    onConfirm: () => void
}

/** A Button that asks for confirmation before running its action. */
export function ConfirmButton({ title, description, confirmLabel, onConfirm, ...buttonProps }: ConfirmButtonProps) {
    const t = useT()
    return (
        <AlertDialog>
            <AlertDialogTrigger asChild>
                <Button {...buttonProps} />
            </AlertDialogTrigger>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>{title}</AlertDialogTitle>
                    <AlertDialogDescription>{description}</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel>{t("shift.back")}</AlertDialogCancel>
                    <AlertDialogAction
                        onClick={onConfirm}
                        className={buttonProps.variant === "destructive" ? buttonVariants({ variant: "destructive" }) : undefined}
                    >
                        {confirmLabel}
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    )
}
