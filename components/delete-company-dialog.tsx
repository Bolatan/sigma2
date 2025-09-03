"use client"

import { useTransition } from "react"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { deleteCompany } from "@/app/admin/companies/actions"

interface DeleteCompanyDialogProps {
  companyId: string
  companyName: string
  onCompanyDeleted: () => void
  onOpenChange: (isOpen: boolean) => void
  isOpen: boolean
}

export function DeleteCompanyDialog({
  companyId,
  companyName,
  onCompanyDeleted,
  isOpen,
  onOpenChange,
}: DeleteCompanyDialogProps) {
  const [isPending, startTransition] = useTransition()

  const handleDelete = async () => {
    startTransition(async () => {
      const result = await deleteCompany(companyId)
      if (result.success) {
        alert(result.message)
        onCompanyDeleted()
        onOpenChange(false)
      } else {
        alert(`Error: ${result.message}`)
      }
    })
  }

  return (
    <AlertDialog open={isOpen} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
          <AlertDialogDescription>
            This action cannot be undone. This will permanently delete the company "{companyName}".
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isPending}>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={handleDelete} disabled={isPending}>
            {isPending ? "Deleting..." : "Yes, delete company"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
