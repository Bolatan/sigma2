"use client";

import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { createClient } from "@/lib/supabase/client"
import { shareReport } from "@/app/admin/reports/actions"
import { useToast } from "@/components/ui/use-toast"

export function ShareSurveyDialog({ survey, isOpen, onOpenChange }) {
  const [teamMembers, setTeamMembers] = useState([])
  const [selectedMembers, setSelectedMembers] = useState([])
  const [format, setFormat] = useState("pdf")
  const { toast } = useToast()

  useEffect(() => {
    if (isOpen && survey.team_id) {
      const supabase = createClient()
      const fetchTeamMembers = async () => {
        const { data, error } = await supabase
          .from("team_members")
          .select("*, profiles(*)")
          .eq("team_id", survey.team_id)
        if (data) {
          setTeamMembers(data)
        }
      }
      fetchTeamMembers()
    }
  }, [isOpen, survey.team_id])

  const handleShare = async () => {
    if (selectedMembers.length === 0) {
      toast({
        title: "No members selected",
        description: "Please select at least one team member to share the report with.",
        variant: "destructive",
      })
      return
    }

    const recipients = selectedMembers.map(
      (id) => teamMembers.find((m) => m.user_id === id)?.profiles.email
    )

    const { success, error } = await shareReport(
      survey.id,
      [
        "study_overview",
        "respondent_profile",
        "brand_awareness_perception",
        "brand_usage_purchase_behavior",
        "customer_satisfaction_loyalty",
        "challenges_improvement_opportunities",
        "outlet_dynamics",
        "product_stocking_restocking",
        "supply_methods_barriers",
        "trade_margins_pricing",
        "trade_customer_lifecycle_support",
        "drivers_of_purchase",
        "marketing_channels_awareness",
        "executive_summary",
        "recommendations",
      ],
      format,
      {},
      recipients,
      survey.title
    )

    if (success) {
      toast({
        title: "Report shared",
        description: "The report has been shared with the selected team members.",
      })
      onOpenChange(false)
    } else {
      toast({
        title: "Error sharing report",
        description: error,
        variant: "destructive",
      })
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Share Report</DialogTitle>
          <DialogDescription>
            Share this report with members of your team.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="format">Report Format</Label>
            <Select value={format} onValueChange={setFormat}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="pdf">PDF</SelectItem>
                <SelectItem value="pptx">PPTX</SelectItem>
                <SelectItem value="excel">Excel</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Team Members</Label>
            <div className="space-y-2">
              {teamMembers.map((member) => (
                <div key={member.id} className="flex items-center space-x-2">
                  <Checkbox
                    id={`member-${member.id}`}
                    checked={selectedMembers.includes(member.user_id)}
                    onCheckedChange={(checked) => {
                      setSelectedMembers((prev) =>
                        checked
                          ? [...prev, member.user_id]
                          : prev.filter((id) => id !== member.user_id)
                      )
                    }}
                  />
                  <Label htmlFor={`member-${member.id}`}>
                    {member.profiles.full_name} ({member.profiles.email})
                  </Label>
                </div>
              ))}
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button onClick={handleShare}>Share</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
