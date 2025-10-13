"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Checkbox } from "@/components/ui/checkbox"
import { getAgents } from "@/app/admin/users/actions"
import { shareSurvey } from "@/app/surveys/actions"
import { useToast } from "@/components/ui/use-toast"

interface Agent {
  id: string
  full_name: string
  email: string
}

export function SurveyShare({ surveyId }: { surveyId: string }) {
  const [agents, setAgents] = useState<Agent[]>([])
  const [selectedAgents, setSelectedAgents] = useState<string[]>([])
  const [isOpen, setIsOpen] = useState(false)
  const { toast } = useToast()

  useEffect(() => {
    async function fetchAgents() {
      const { data, error } = await getAgents()
      if (error) {
        console.error(error)
        return
      }
      if (data) {
        setAgents(data)
      }
    }
    fetchAgents()
  }, [])

  const handleShare = async () => {
    if (selectedAgents.length === 0) {
      toast({
        title: "No agents selected",
        description: "Please select at least one agent to share the survey with.",
        variant: "destructive",
      })
      return
    }

    const { success, error } = await shareSurvey(surveyId, selectedAgents)

    if (success) {
      toast({
        title: "Survey shared",
        description: "The survey has been shared with the selected agents.",
      })
      setIsOpen(false)
    } else {
      toast({
        title: "Error sharing survey",
        description: error,
        variant: "destructive",
      })
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button>Share Survey</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Share Survey</DialogTitle>
          <DialogDescription>Select the agents you want to share this survey with.</DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          {agents.map((agent) => (
            <div key={agent.id} className="flex items-center space-x-2">
              <Checkbox
                id={agent.id}
                onCheckedChange={(checked) => {
                  setSelectedAgents((prev) =>
                    checked ? [...prev, agent.id] : prev.filter((id) => id !== agent.id)
                  )
                }}
              />
              <label htmlFor={agent.id} className="text-sm font-medium leading-none">
                {agent.full_name} ({agent.email})
              </label>
            </div>
          ))}
        </div>
        <DialogFooter>
          <Button onClick={handleShare}>Share</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}