"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { shareReport } from "@/app/admin/reports/actions"
import { useToast } from "@/components/ui/use-toast"

export function ShareSurveyDialog({ survey, isOpen, onOpenChange }) {
  const [recipientEmails, setRecipientEmails] = useState("")
  const [format, setFormat] = useState("pdf")
  const { toast } = useToast()

  const handleShare = async () => {
    const emails = recipientEmails.split(",").map(email => email.trim()).filter(email => email);
    if (emails.length === 0) {
      toast({
        title: "No recipients entered",
        description: "Please enter at least one email address.",
        variant: "destructive",
      })
      return
    }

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
      emails,
      survey.title
    )

    if (success) {
      toast({
        title: "Report shared",
        description: "The report has been shared with the specified recipients.",
      })
      onOpenChange(false)
      setRecipientEmails("") // Clear the input after successful share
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
            Enter recipient emails, separated by commas.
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
            <Label htmlFor="recipient-emails">Recipient Emails</Label>
            <Textarea
              id="recipient-emails"
              placeholder="user1@example.com, user2@example.com"
              value={recipientEmails}
              onChange={(e) => setRecipientEmails(e.target.value)}
            />
          </div>
        </div>
        <DialogFooter>
          <Button onClick={handleShare}>Share</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
