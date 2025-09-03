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
import { deleteSurvey } from "@/app/admin/surveys/actions"
import { toast } from "sonner"

interface DeleteSurveyDialogProps {
  surveyId: string
  surveyTitle: string
  onSurveyDeleted: () => void
  onOpenChange: (isOpen: boolean) => void
  isOpen: boolean
}

export function DeleteSurveyDialog({
  surveyId,
  surveyTitle,
  onSurveyDeleted,
  isOpen,
  onOpenChange,
}: DeleteSurveyDialogProps) {
  const [isPending, startTransition] = useTransition()

  const handleDelete = async () => {
    startTransition(async () => {
      const result = await deleteSurvey(surveyId)
      if (result.success) {
        toast.success(result.message)
        onSurveyDeleted()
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
            This action cannot be undone. This will permanently delete the survey "{surveyTitle}" and all its associated responses.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isPending}>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={handleDelete} disabled={isPending}>
            {isPending ? "Deleting..." : "Yes, delete survey"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
