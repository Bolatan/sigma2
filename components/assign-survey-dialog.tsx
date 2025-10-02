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

type Agent = {
  id: string
  full_name: string
}

interface AssignSurveyDialogProps {
  surveyId: string
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
  onSurveyAssigned: () => void
}

export function AssignSurveyDialog({
  surveyId,
  isOpen,
  onOpenChange,
  onSurveyAssigned,
}: AssignSurveyDialogProps) {
  const [isSaving, setIsSaving] = useState(false)
  const [selectedAgent, setSelectedAgent] = useState<string | null>(null)
  const [agents, setAgents] = useState<Agent[]>([])
  const supabase = createClient()

  useEffect(() => {
    if (isOpen) {
      fetchAgents()
    }
  }, [isOpen])

  const fetchAgents = async () => {
    const { data, error } = await supabase.from("profiles").select("id, full_name").eq("role", "agent")
    if (data) setAgents(data)
  }

  const handleAssignSurvey = async () => {
    if (!selectedAgent) {
      alert("Please select an agent.")
      return
    }

    setIsSaving(true)
    try {
      // 1. Assign the survey to the agent in the database
      const { error: assignError } = await supabase
        .from("surveys")
        .update({ agent_id: selectedAgent })
        .eq("id", surveyId)

      if (assignError) throw assignError

      // 2. Invoke the Edge Function to send a notification
      const { error: functionError } = await supabase.functions.invoke("send-notification", {
        body: { surveyId, agentId: selectedAgent },
      })

      if (functionError) {
        // Log the error but don't block the user. The assignment was successful.
        console.error("Failed to send notification:", functionError)
        alert("Survey assigned, but failed to send notification email.")
      } else {
        alert("Survey assigned successfully and notification sent!")
      }

      onSurveyAssigned()
      onOpenChange(false)
    } catch (error: any) {
      console.error("Error assigning survey:", error)
      alert(`An error occurred: ${error.message}`)
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Assign Survey to Agent</DialogTitle>
          <DialogDescription>Select an agent to assign this survey to.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label htmlFor="agent">Agent</Label>
            <Select onValueChange={setSelectedAgent}>
              <SelectTrigger id="agent">
                <SelectValue placeholder="Select an agent" />
              </SelectTrigger>
              <SelectContent>
                {agents.map((agent) => (
                  <SelectItem key={agent.id} value={agent.id}>
                    {agent.full_name}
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
