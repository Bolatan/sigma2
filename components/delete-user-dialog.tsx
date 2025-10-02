"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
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
import { deleteUser } from "@/app/admin/users/actions"
import { toast } from "sonner"
import { User } from "@supabase/supabase-js"

interface DeleteUserDialogProps {
  isOpen: boolean
  onClose: () => void
  user: User | null
}

export function DeleteUserDialog({
  isOpen,
  onClose,
  user,
}: DeleteUserDialogProps) {
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleDelete = async () => {
    if (!user) return

    setIsSubmitting(true)
    const formData = new FormData()
    formData.append("userId", user.id)

    const result = await deleteUser(formData)

    if (result.error) {
      toast.error(result.error)
    } else {
      toast.success("User deleted successfully!")
      onClose()
    }
    setIsSubmitting(false)
  }

  return (
    <AlertDialog open={isOpen} onOpenChange={onClose}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Are you sure?</AlertDialogTitle>
          <AlertDialogDescription>
            This action cannot be undone. This will permanently delete the user
            account.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={handleDelete} disabled={isSubmitting}>
            {isSubmitting ? "Deleting..." : "Delete"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}