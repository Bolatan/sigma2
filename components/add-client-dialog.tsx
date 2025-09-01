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

export function AddClientDialog({ onClientAdded }: { onClientAdded: () => void }) {
  const [isOpen, setIsOpen] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [fullName, setFullName] = useState("")
  const [email, setEmail] = useState("")
  const [company, setCompany] = useState("")
  const [password, setPassword] = useState("")
  const supabase = createClient()

  const handleAddClient = async () => {
    if (!fullName || !email || !company || !password) {
      alert("Please fill out all fields.")
      return
    }

    setIsSaving(true)
    try {
      const {
        data: { user: agent },
      } = await supabase.auth.getUser()
      if (!agent) throw new Error("Agent not found")

      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: fullName,
            company_name: company,
            role: "client",
            username: email,
          },
        },
      })

      if (error) throw error
      if (!data.user) throw new Error("Client could not be created.")

      const { error: linkError } = await supabase
        .from("agent_clients")
        .insert({ agent_id: agent.id, client_id: data.user.id })

      if (linkError) throw linkError

      alert("Client added successfully!")
      onClientAdded()
      setIsOpen(false)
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
          Add Client
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add New Client</DialogTitle>
          <DialogDescription>Enter the details for the new client.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label htmlFor="full-name">Full Name</Label>
            <Input id="full-name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="company">Company Name</Label>
            <Input id="company" value={company} onChange={(e) => setCompany(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="password">Password</Label>
            <Input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          <Button onClick={handleAddClient} disabled={isSaving} className="w-full">
            {isSaving ? "Adding Client..." : "Add Client"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
