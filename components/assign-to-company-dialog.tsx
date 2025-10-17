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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Label } from "@/components/ui/label"

type Company = {
  id: string
  name: string
}

interface AssignToCompanyDialogProps {
  surveyId: string
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
  onSurveyAssigned: () => void
}

export function AssignToCompanyDialog({
  surveyId,
  isOpen,
  onOpenChange,
  onSurveyAssigned,
}: AssignToCompanyDialogProps) {
  const [isSaving, setIsSaving] = useState(false)
  const [selectedCompany, setSelectedCompany] = useState<string | null>(null)
  const [companies, setCompanies] = useState<Company[]>([])
  const supabase = createClient()

  useEffect(() => {
    if (isOpen) {
      fetchCompanies()
    }
  }, [isOpen])

  const fetchCompanies = async () => {
    const { data, error } = await supabase.from("companies").select("id, name")
    if (data) setCompanies(data)
  }

  const handleAssignSurvey = async () => {
    if (!selectedCompany) {
      alert("Please select a company.")
      return
    }

    setIsSaving(true)
    try {
      // Prevent duplicate assignment in company_surveys
      const { data: existing } = await supabase
        .from("company_surveys")
        .select("id")
        .eq("company_id", selectedCompany)
        .eq("survey_id", surveyId)
        .limit(1)
      if (!existing || existing.length === 0) {
        const { error: insertError } = await supabase
          .from("company_surveys")
          .insert({ company_id: selectedCompany, survey_id: surveyId })

        if (insertError) throw insertError
      }

      // Optionally also set surveys.company_id for backward compatibility / single-source convenience
      const { error: updateError } = await supabase
        .from("surveys")
        .update({ company_id: selectedCompany })
        .eq("id", surveyId)

      if (updateError) throw updateError

      alert("Survey assigned successfully!")
      onSurveyAssigned()
      onOpenChange(false)
    } catch (error: any) {
      alert(error.message || String(error))
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Assign Survey to Company</DialogTitle>
          <DialogDescription>Select a company to assign this survey to.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label htmlFor="company">Company</Label>
            <Select onValueChange={setSelectedCompany}>
              <SelectTrigger id="company">
                <SelectValue placeholder="Select a company" />
              </SelectTrigger>
              <SelectContent>
                {companies.map((company) => (
                  <SelectItem key={company.id} value={company.id}>
                    {company.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button onClick={handleAssignSurvey} disabled={isSaving} className="w-full">
            {isSaving ? "Assigning..." : "Assign Survey"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
