"use client"

import { useEffect } from "react"
import { useFormState, useFormStatus } from "react-dom"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { createProject, updateProject } from "@/app/admin/projects/actions"

type Project = {
  id: string;
  name: string;
  description: string | null;
};

type ProjectFormDialogProps = {
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
  onProjectAdded: () => void
  project: Project | null
}

const initialState = {
  message: "",
  errors: {},
  success: false,
}

function SubmitButton({ isEditing }: { isEditing: boolean }) {
  const { pending } = useFormStatus()
  return (
    <Button type="submit" disabled={pending}>
      {pending ? "Saving..." : isEditing ? "Save Changes" : "Create Project"}
    </Button>
  )
}

export function ProjectFormDialog({
  isOpen,
  onOpenChange,
  onProjectAdded,
  project,
}: ProjectFormDialogProps) {
  const action = project ? updateProject : createProject
  const [state, formAction] = useFormState(action, initialState)

  useEffect(() => {
    if (state.success) {
      onProjectAdded()
      onOpenChange(false)
    }
  }, [state, onProjectAdded, onOpenChange])

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{project ? "Edit Project" : "Create Project"}</DialogTitle>
          <DialogDescription>
            {project
              ? "Update the details of your project."
              : "Create a new project to group your surveys."}
          </DialogDescription>
        </DialogHeader>
        <form action={formAction}>
          {project && <input type="hidden" name="id" value={project.id} />}
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="name">Project Name</Label>
              <Input
                id="name"
                name="name"
                defaultValue={project?.name || ""}
                placeholder="Enter project name"
              />
              {state?.errors?.name && <p className="text-red-500 text-sm">{state.errors.name[0]}</p>}
            </div>
            <div className="grid gap-2">
              <Label htmlFor="description">Description</Label>
              <Input
                id="description"
                name="description"
                defaultValue={project?.description || ""}
                placeholder="Enter project description (optional)"
              />
              {state?.errors?.description && <p className="text-red-500 text-sm">{state.errors.description[0]}</p>}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <SubmitButton isEditing={!!project} />
          </DialogFooter>
          {state.message && !state.success && <p className="text-red-500 text-sm mt-4">{state.message}</p>}
        </form>
      </DialogContent>
    </Dialog>
  )
}
