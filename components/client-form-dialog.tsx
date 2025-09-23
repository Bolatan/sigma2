"use client"

import { useState, useEffect, useTransition } from "react"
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { createClient as createClientAction, updateClient } from "@/app/admin/clients/actions"
import { toast } from "sonner"

type Company = {
  id: string
  name: string
}

type Client = {
  id: string
  full_name: string
  username: string
  email: string
  company_id: string | null
}

interface ClientFormDialogProps {
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
  onClientAdded: () => void
  client: Client | null
}

export function ClientFormDialog({ isOpen, onOpenChange, onClientAdded, client }: ClientFormDialogProps) {
  const [isPending, startTransition] = useTransition()
  const [fullName, setFullName] = useState("")
  const [username, setUsername] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [selectedCompany, setSelectedCompany] = useState<string | undefined>(undefined)
  const [companies, setCompanies] = useState<Company[]>([])
  const supabase = createClient()

  const isEditMode = client !== null

  useEffect(() => {
    if (isOpen) {
      fetchCompanies()
    }
  }, [isOpen])

  useEffect(() => {
    if (isOpen && isEditMode) {
      setFullName(client.full_name)
      setEmail(client.email)
      setUsername(client.username)
      setSelectedCompany(client.company_id ?? undefined)
      setPassword("")
    } else {
      setFullName("")
      setEmail("")
      setPassword("")
      setUsername("")
      setSelectedCompany(undefined)
    }
  }, [isOpen, client, isEditMode])

  const fetchCompanies = async () => {
    const { data, error } = await supabase.from("companies").select("id, name")
    if (data) setCompanies(data)
  }

  const handleSave = async () => {
    startTransition(async () => {
      if (isEditMode) {
        const formData = new FormData()
        formData.append("userId", client.id)
        formData.append("fullName", fullName)
        formData.append("companyId", selectedCompany || "")
        if (password) {
          formData.append("password", password)
        }

        const result = await updateClient(formData)
        if (result.success) {
          toast.success(result.message)
          onClientAdded()
          onOpenChange(false)
        } else {
          toast.error(result.message)
        }
        return
      }

      // Add mode logic
      if (!fullName || !email || !password || !selectedCompany || !username) {
        toast.error("Please fill out all fields.")
        return
      }

      const formData = new FormData()
      formData.append("fullName", fullName)
      formData.append("username", username)
      formData.append("email", email)
      formData.append("password", password)
      formData.append("companyId", selectedCompany)

      const result = await createClientAction(formData)
      if (result.success) {
        toast.success(result.message)
        onClientAdded()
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
          <DialogTitle>{isEditMode ? "Edit Client" : "Add New Client"}</DialogTitle>
          <DialogDescription>
            {isEditMode ? "Update the details for this client." : "Enter the details for the new client user."}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label htmlFor="full-name">Full Name</Label>
            <Input id="full-name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="username">Username</Label>
            <Input id="username" value={username} onChange={(e) => setUsername(e.target.value)} disabled={isEditMode} />
          </div>
          <div>
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} disabled={isEditMode} />
          </div>
          <div>
            <Label htmlFor="password">Password</Label>
            <Input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder={isEditMode ? "Leave blank to keep current password" : ""}/>
          </div>
          <div>
            <Label htmlFor="company">Company</Label>
            <Select value={selectedCompany} onValueChange={setSelectedCompany}>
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
          <Button onClick={handleSave} disabled={isPending} className="w-full">
            {isPending ? (isEditMode ? "Saving..." : "Adding Client...") : (isEditMode ? "Save Changes" : "Add Client")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
