"use client"

import { useState, useEffect, useTransition } from "react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { createCompany, updateCompany } from "@/app/admin/companies/actions"
import { toast } from "sonner"

type Company = {
  id: string
  name: string
  created_at: string
}

interface CompanyFormDialogProps {
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
  onCompanyAction: () => void
  company: Company | null
}

export function CompanyFormDialog({ isOpen, onOpenChange, onCompanyAction, company }: CompanyFormDialogProps) {
  const [companyName, setCompanyName] = useState("")
  const [isPending, startTransition] = useTransition()
  const isEditMode = company !== null

  useEffect(() => {
    setCompanyName(isEditMode ? company.name : "")
  }, [isOpen, company, isEditMode])

  const handleSubmit = async () => {
    startTransition(async () => {
      const formData = new FormData()
      formData.append("name", companyName)

      const action = isEditMode ? updateCompany : createCompany
      if (isEditMode) {
        formData.append("companyId", company.id)
      }

      const result = await action(formData)
      if (result.success) {
        toast.success(result.message)
        onCompanyAction()
        onOpenChange(false)
      } else {
        toast.error(result.message)
      }
    })
  }

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isEditMode ? "Edit Company" : "Add New Company"}</DialogTitle>
          <DialogDescription>
            {isEditMode ? "Update the details for this company." : "Enter the details for the new company."}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label htmlFor="name">Company Name</Label>
            <Input id="name" name="name" value={companyName} onChange={(e) => setCompanyName(e.target.value)} />
          </div>
          <Button onClick={handleSubmit} disabled={isPending} className="w-full">
             {isPending ? (isEditMode ? "Saving..." : "Creating...") : (isEditMode ? "Save Changes" : "Add Company")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
