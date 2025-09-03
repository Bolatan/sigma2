"use client"

import { useState, useEffect } from "react"
import { createClient } from "@/lib/supabase/client"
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

type Company = {
  id: string
  name: string
  created_at: string
}

interface CompanyFormDialogProps {
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
  onCompanyAdded: () => void
  company: Company | null
}

export function CompanyFormDialog({ isOpen, onOpenChange, onCompanyAdded, company }: CompanyFormDialogProps) {
  const [isSaving, setIsSaving] = useState(false)
  const [companyName, setCompanyName] = useState("")
  const supabase = createClient()

  const isEditMode = company !== null

  useEffect(() => {
    if (isEditMode) {
      setCompanyName(company.name)
    } else {
      setCompanyName("")
    }
  }, [isOpen, company])

  const handleSave = async () => {
    if (!companyName) {
      alert("Please enter a company name.")
      return
    }

    setIsSaving(true)
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) throw new Error("User not found")

      let error

      if (isEditMode) {
        const { error: updateError } = await supabase
          .from("companies")
          .update({ name: companyName })
          .eq("id", company.id)
        error = updateError
      } else {
        const { error: insertError } = await supabase.from("companies").insert({
          name: companyName,
          created_by: user.id,
        })
        error = insertError
      }

      if (error) throw error

      alert(`Company ${isEditMode ? "updated" : "added"} successfully!`)
      onCompanyAdded()
      onOpenChange(false)
    } catch (error: any) {
      alert(error.message)
    } finally {
      setIsSaving(false)
    }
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
            <Label htmlFor="company-name">Company Name</Label>
            <Input id="company-name" value={companyName} onChange={(e) => setCompanyName(e.target.value)} />
          </div>
          <Button onClick={handleSave} disabled={isSaving} className="w-full">
            {isSaving ? (isEditMode ? "Saving Changes..." : "Adding Company...") : (isEditMode ? "Save Changes" : "Add Company")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
