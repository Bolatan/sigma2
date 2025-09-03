"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { SurveyBuilder } from "./survey-builder"
import { Plus } from "lucide-react"

interface CreateSurveyDialogProps {
  triggerButton?: React.ReactNode
}

export function CreateSurveyDialog({ triggerButton }: CreateSurveyDialogProps) {
  const [isOpen, setIsOpen] = useState(false)

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        {triggerButton ? (
          triggerButton
        ) : (
          <Button>
            <Plus className="w-4 h-4 mr-2" />
            Create Survey
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-w-4xl h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>Create a new survey</DialogTitle>
          <DialogDescription>
            Fill out the details below to build and launch your survey.
          </DialogDescription>
        </DialogHeader>
        <div className="flex-grow overflow-y-auto">
          <SurveyBuilder />
        </div>
      </DialogContent>
    </Dialog>
  )
}
