"use client"

import { useState } from "react"
import { createClient } from "@/lib/supabase/client"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { PlusCircle } from "lucide-react"

export function AddCompanyDialog({ onCompanyAdded }: { onCompanyAdded: () => void }) {
  const [isOpen, setIsOpen] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [companyName, setCompanyName] = useState("")
  const supabase = createClient()

  const handleAddCompany = async () => {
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

      const { error } = await supabase.from("companies").insert({
        name: companyName,
        created_by: user.id,
      })

      if (error) throw error

      alert("Company added successfully!")
      onCompanyAdded()
      setIsOpen(false)
      setCompanyName("")
    } catch (error: any) {
      alert(error.message)
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button>
          <PlusCircle className="w-4 h-4 mr-2" />
          Add Company
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add New Company</DialogTitle>
          <DialogDescription>Enter the details for the new company.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label htmlFor="company-name">Company Name</Label>
            <Input id="company-name" value={companyName} onChange={(e) => setCompanyName(e.target.value)} />
          </div>
          <Button onClick={handleAddCompany} disabled={isSaving} className="w-full">
            {isSaving ? "Adding Company..." : "Add Company"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
