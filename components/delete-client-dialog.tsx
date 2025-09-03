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
import { deleteClient } from "@/app/admin/clients/actions"
import { toast } from "sonner"

interface DeleteClientDialogProps {
  clientId: string
  clientName: string
  onClientDeleted: () => void
  onOpenChange: (isOpen: boolean) => void
  isOpen: boolean
}

export function DeleteClientDialog({
  clientId,
  clientName,
  onClientDeleted,
  isOpen,
  onOpenChange,
}: DeleteClientDialogProps) {
  const [isPending, startTransition] = useTransition()

  const handleDelete = async () => {
    startTransition(async () => {
      const result = await deleteClient(clientId)
      if (result.success) {
        toast.success(result.message)
        onClientDeleted()
        onOpenChange(false)
      } else {
        toast.error(result.message)
      }
    })
  }

  return (
    <AlertDialog open={isOpen} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
          <AlertDialogDescription>
            This action cannot be undone. This will permanently delete the client "{clientName}" and all their associated data.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isPending}>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={handleDelete} disabled={isPending}>
            {isPending ? "Deleting..." : "Yes, delete client"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
