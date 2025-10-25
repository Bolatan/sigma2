"use client"

import { useState, useEffect, useTransition } from "react"
import { toast } from "sonner"
import { createClient } from "@/lib/supabase/client"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
import { Clock, Mail, Plus, Trash2, Edit, Download, Send, Loader2 } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import MultipleSelector, { Option } from "@/components/ui/multiple-selector"
import { sendScheduledReportNow } from "@/app/admin/analytics/actions"

interface ScheduledReport {
  id: string
  title: string
  description: string
  report_type: "summary" | "detailed" | "comparison" | "trend"
  format: "pdf" | "excel" | "csv" | "pptx"
  schedule: "daily" | "weekly" | "monthly" | "quarterly"
  recipients: string[]
  is_active: boolean
  last_sent: string | null
  next_send: string
  survey_ids: string[]
  created_by: string
}

interface Survey {
  id: string
  title: string
}

export function AutomatedReporting() {
  const [scheduledReports, setScheduledReports] = useState<ScheduledReport[]>([])
  const [surveys, setSurveys] = useState<Survey[]>([])
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false)
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false)
  const [editingReport, setEditingReport] = useState<ScheduledReport | null>(null)
  const [loading, setLoading] = useState(true)
  const [isSending, startSendingTransition] = useTransition()
  const [sendingReportId, setSendingReportId] = useState<string | null>(null)
  const [newReport, setNewReport] = useState({
    title: "",
    description: "",
    report_type: "summary" as const,
    format: "pdf" as const,
    schedule: "weekly" as const,
    recipients: [""],
    survey_ids: [] as string[],
  })

  useEffect(() => {
    fetchData()
  }, [])

  const fetchData = async () => {
    console.log("=== FETCHDATA STARTING ===")
    const supabase = createClient()
    setLoading(true)
    try {
      console.log("Fetching surveys...")
      const { data: surveysData, error: surveysError } = await supabase.from("surveys").select("id, title")
      if (surveysError) {
        console.error("Survey fetch error:", surveysError)
        throw surveysError
      }
      console.log("Surveys fetched:", surveysData?.length || 0)
      setSurveys(surveysData || [])

      console.log("Fetching scheduled reports...")
      const { data: reportsData, error: reportsError } = await supabase
        .from("scheduled_reports")
        .select("*")
        .order("created_at", { ascending: false })

      if (reportsError) {
        console.error("Reports fetch error:", reportsError)
        throw reportsError
      }

      console.log("=== ALL REPORTS FROM DATABASE ===")
      console.log("Total reports:", reportsData?.length || 0)
      
      // Only show recurring reports, exclude on-demand reports
      const recurringSchedules = ["daily", "weekly", "monthly", "quarterly"]
      const filteredReports = reportsData?.filter(report => {
        if (!report.schedule) return false
        
        const scheduleValue = String(report.schedule).trim().toLowerCase()
        const isRecurring = recurringSchedules.includes(scheduleValue)
        const isNotOnDemand = !scheduleValue.includes("demand")
        
        console.log(`Report: ${report.title}, Schedule: "${scheduleValue}", Include: ${isRecurring && isNotOnDemand}`)
        
        return isRecurring && isNotOnDemand
      }) || []

      console.log("\n=== FILTERED REPORTS (TO DISPLAY) ===")
      console.log("Filtered count:", filteredReports.length)
      
      setScheduledReports(filteredReports)
    } catch (error) {
      console.error("=== ERROR IN FETCHDATA ===", error)
      toast.error("Failed to load reports")
    } finally {
      setLoading(false)
      console.log("=== FETCHDATA COMPLETE ===")
    }
  }

  const handleSendNow = (reportId: string) => {
    setSendingReportId(reportId)
    startSendingTransition(async () => {
      toast.info("Sending report now...")
      
      try {
        const result = await sendScheduledReportNow(reportId)
        
        if (result.success) {
          toast.success("Report sent successfully!")
          await fetchData()
        } else {
          console.error("Send report error:", result.error)
          toast.error(`Failed to send report: ${result.error || "Unknown error"}`)
        }
      } catch (error) {
        console.error("Exception in handleSendNow:", error)
        toast.error(`Failed to send report: ${error instanceof Error ? error.message : "Unknown error"}`)
      } finally {
        setSendingReportId(null)
      }
    })
  }

  const createScheduledReport = async () => {
    // Validate required fields
    const validRecipients = newReport.recipients.filter(r => r.trim().length > 0)
    
    if (!newReport.title.trim()) {
      toast.error("Please enter a report title")
      return
    }
    
    if (newReport.survey_ids.length === 0) {
      toast.error("Please select at least one survey")
      return
    }
    
    if (validRecipients.length === 0) {
      toast.error("Please add at least one recipient email")
      return
    }

    const supabase = createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      toast.error("You must be logged in to create a report")
      return
    }

    const reportToInsert = {
      title: newReport.title.trim(),
      description: newReport.description.trim(),
      report_type: newReport.report_type,
      format: newReport.format,
      schedule: newReport.schedule,
      recipients: validRecipients,
      survey_ids: newReport.survey_ids,
      next_send: getNextSendDate(newReport.schedule),
      created_by: user.id,
      is_active: true,
    }

    console.log("Creating report:", reportToInsert)

    const { error } = await supabase.from("scheduled_reports").insert(reportToInsert)

    if (error) {
      console.error("Error creating report:", error)
      toast.error(`Failed to create scheduled report: ${error.message}`)
    } else {
      toast.success("Scheduled report created successfully")
      await fetchData()
      setIsCreateDialogOpen(false)
      setNewReport({
        title: "",
        description: "",
        report_type: "summary",
        format: "pdf",
        schedule: "weekly",
        recipients: [""],
        survey_ids: [],
      })
    }
  }

  const getNextSendDate = (schedule: string) => {
    const now = new Date()
    switch (schedule) {
      case "daily":
        now.setDate(now.getDate() + 1)
        break
      case "weekly":
        now.setDate(now.getDate() + 7)
        break
      case "monthly":
        now.setMonth(now.getMonth() + 1)
        break
      case "quarterly":
        now.setMonth(now.getMonth() + 3)
        break
    }
    return now.toISOString().split("T")[0]
  }

  const toggleReportStatus = async (reportId: string, currentStatus: boolean) => {
    const supabase = createClient()
    const { error } = await supabase
      .from("scheduled_reports")
      .update({ is_active: !currentStatus })
      .eq("id", reportId)

    if (error) {
      console.error("Error updating report status:", error)
      toast.error("Failed to update report status")
    } else {
      toast.success(`Report ${!currentStatus ? "activated" : "paused"}`)
      setScheduledReports((prev) =>
        prev.map((report) => (report.id === reportId ? { ...report, is_active: !report.is_active } : report)),
      )
    }
  }

  const deleteReport = async (reportId: string) => {
    if (!window.confirm("Are you sure you want to delete this report?")) {
      return
    }
    const supabase = createClient()
    const { error } = await supabase.from("scheduled_reports").delete().eq("id", reportId)

    if (error) {
      console.error("Error deleting report:", error)
      toast.error("Failed to delete report")
    } else {
      toast.success("Report deleted successfully")
      setScheduledReports((prev) => prev.filter((report) => report.id !== reportId))
    }
  }

  const handleEditClick = (report: ScheduledReport) => {
    setEditingReport({ ...report })
    setIsEditDialogOpen(true)
  }

  const updateScheduledReport = async () => {
    if (!editingReport) return

    const validRecipients = editingReport.recipients.filter(r => r.trim().length > 0)
    
    if (!editingReport.title.trim()) {
      toast.error("Please enter a report title")
      return
    }
    
    if (editingReport.survey_ids.length === 0) {
      toast.error("Please select at least one survey")
      return
    }
    
    if (validRecipients.length === 0) {
      toast.error("Please add at least one recipient email")
      return
    }

    const supabase = createClient()
    const { error } = await supabase
      .from("scheduled_reports")
      .update({
        title: editingReport.title.trim(),
        description: editingReport.description.trim(),
        report_type: editingReport.report_type,
        format: editingReport.format,
        schedule: editingReport.schedule,
        recipients: validRecipients,
        survey_ids: editingReport.survey_ids,
      })
      .eq("id", editingReport.id)

    if (error) {
      console.error("Error updating report:", error)
      toast.error(`Failed to update scheduled report: ${error.message}`)
    } else {
      toast.success("Report updated successfully")
      await fetchData()
      setIsEditDialogOpen(false)
      setEditingReport(null)
    }
  }

  const addRecipient = () => {
    setNewReport((prev) => ({
      ...prev,
      recipients: [...prev.recipients, ""],
    }))
  }

  const updateRecipient = (index: number, value: string) => {
    setNewReport((prev) => ({
      ...prev,
      recipients: prev.recipients.map((recipient, i) => (i === index ? value : recipient)),
    }))
  }

  const removeRecipient = (index: number) => {
    setNewReport((prev) => ({
      ...prev,
      recipients: prev.recipients.filter((_, i) => i !== index),
    }))
  }

  const addEditRecipient = () => {
    if (!editingReport) return
    setEditingReport((prev) => ({
      ...prev!,
      recipients: [...prev!.recipients, ""],
    }))
  }

  const updateEditRecipient = (index: number, value: string) => {
    if (!editingReport) return
    setEditingReport((prev) => ({
      ...prev!,
      recipients: prev!.recipients.map((recipient, i) => (i === index ? value : recipient)),
    }))
  }

  const removeEditRecipient = (index: number) => {
    if (!editingReport) return
    setEditingReport((prev) => ({
      ...prev!,
      recipients: prev!.recipients.filter((_, i) => i !== index),
    }))
  }

  const getScheduleColor = (schedule: string) => {
    switch (schedule) {
      case "daily":
        return "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300"
      case "weekly":
        return "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300"
      case "monthly":
        return "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-300"
      case "quarterly":
        return "bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-300"
      default:
        return "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-300"
    }
  }

  if (loading) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center justify-center">
            <Loader2 className="w-6 h-6 animate-spin mr-2" />
            <span className="text-muted-foreground">Loading automated reports...</span>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Scheduled Reporting</CardTitle>
              <CardDescription>Schedule and manage automated report generation and delivery</CardDescription>
            </div>
            <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
              <DialogTrigger asChild>
                <Button>
                  <Plus className="w-4 h-4 mr-2" />
                  Schedule Report
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>Schedule New Report</DialogTitle>
                  <DialogDescription>
                    Create an automated report that will be generated and sent regularly
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-6 py-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="title">Report Title *</Label>
                      <Input
                        id="title"
                        placeholder="Weekly Customer Survey Report"
                        value={newReport.title}
                        onChange={(e) => setNewReport({ ...newReport, title: e.target.value })}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="schedule">Schedule *</Label>
                      <Select
                        value={newReport.schedule}
                        onValueChange={(value: any) => setNewReport({ ...newReport, schedule: value })}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="daily">Daily</SelectItem>
                          <SelectItem value="weekly">Weekly</SelectItem>
                          <SelectItem value="monthly">Monthly</SelectItem>
                          <SelectItem value="quarterly">Quarterly</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="description">Description</Label>
                    <Textarea
                      id="description"
                      placeholder="Brief description of the report content and purpose"
                      value={newReport.description}
                      onChange={(e) => setNewReport({ ...newReport, description: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Surveys *</Label>
                    <MultipleSelector
                      value={newReport.survey_ids.map((id) => ({
                        value: id,
                        label: surveys.find((s) => s.id === id)?.title || id,
                      }))}
                      onChange={(options) => {
                        setNewReport({ ...newReport, survey_ids: options.map((o) => o.value) })
                      }}
                      defaultOptions={surveys.map((survey) => ({
                        value: survey.id,
                        label: survey.title,
                      }))}
                      placeholder="Select one or more surveys"
                      emptyIndicator="No surveys found."
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Report Type</Label>
                      <Select
                        value={newReport.report_type}
                        onValueChange={(value: any) => setNewReport({ ...newReport, report_type: value })}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="summary">Summary Report</SelectItem>
                          <SelectItem value="detailed">Detailed Analysis</SelectItem>
                          <SelectItem value="comparison">Comparison Report</SelectItem>
                          <SelectItem value="trend">Trend Analysis</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>Format</Label>
                      <Select
                        value={newReport.format}
                        onValueChange={(value: any) => setNewReport({ ...newReport, format: value })}
                      >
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
                  </div>
                  <div className="space-y-2">
                    <Label>Email Recipients *</Label>
                    {newReport.recipients.map((recipient, index) => (
                      <div key={index} className="flex gap-2">
                        <Input
                          type="email"
                          placeholder="email@example.com"
                          value={recipient}
                          onChange={(e) => updateRecipient(index, e.target.value)}
                        />
                        {newReport.recipients.length > 1 && (
                          <Button variant="outline" size="icon" onClick={() => removeRecipient(index)}>
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        )}
                      </div>
                    ))}
                    <Button variant="outline" size="sm" onClick={addRecipient} className="w-full">
                      <Plus className="w-4 h-4 mr-2" />
                      Add Recipient
                    </Button>
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setIsCreateDialogOpen(false)}>
                    Cancel
                  </Button>
                  <Button onClick={createScheduledReport}>Create Schedule</Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </CardHeader>
        <CardContent>
          {scheduledReports.length === 0 ? (
            <div className="text-center py-12">
              <Mail className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
              <h3 className="text-lg font-medium mb-2">No scheduled reports</h3>
              <p className="text-sm text-muted-foreground mb-4">
                Create your first automated report to start receiving regular insights
              </p>
              <Button onClick={() => setIsCreateDialogOpen(true)}>
                <Plus className="w-4 h-4 mr-2" />
                Schedule Report
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              {scheduledReports.map((report) => (
                <Card key={report.id} className="hover:shadow-md transition-shadow">
                  <CardHeader>
                    <div className="flex items-start justify-between">
                      <div className="space-y-2">
                        <div className="flex items-center gap-3">
                          <CardTitle className="text-lg">{report.title}</CardTitle>
                          <Badge className={getScheduleColor(report.schedule)}>{report.schedule}</Badge>
                          <Badge variant={report.is_active ? "default" : "secondary"}>
                            {report.is_active ? "Active" : "Paused"}
                          </Badge>
                        </div>
                        <CardDescription>{report.description}</CardDescription>
                      </div>
                      <div className="flex gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleSendNow(report.id)}
                          disabled={isSending && sendingReportId === report.id}
                          title="Send report now"
                        >
                          {isSending && sendingReportId === report.id ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <Send className="w-4 h-4" />
                          )}
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => handleEditClick(report)} title="Edit report">
                          <Edit className="w-4 h-4" />
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => deleteReport(report.id)} title="Delete report">
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                      <div>
                        <span className="text-muted-foreground">Type:</span>
                        <div className="font-medium capitalize">{report.report_type}</div>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Format:</span>
                        <div className="font-medium uppercase">{report.format}</div>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Recipients:</span>
                        <div className="font-medium">{report.recipients.length} emails</div>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Surveys:</span>
                        <div className="font-medium">{report.survey_ids.length} selected</div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4 text-sm text-muted-foreground">
                        <div className="flex items-center gap-1">
                          <Clock className="w-4 h-4" />
                          <span>Next: {new Date(report.next_send).toLocaleDateString()}</span>
                        </div>
                        {report.last_sent && (
                          <div className="flex items-center gap-1">
                            <Mail className="w-4 h-4" />
                            <span>Last: {new Date(report.last_sent).toLocaleDateString()}</span>
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <Label htmlFor={`toggle-${report.id}`} className="text-sm">
                          {report.is_active ? "Active" : "Paused"}
                        </Label>
                        <Switch
                          id={`toggle-${report.id}`}
                          checked={report.is_active}
                          onCheckedChange={() => toggleReportStatus(report.id, report.is_active)}
                        />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Edit Report Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Scheduled Report</DialogTitle>
            <DialogDescription>Update the details of your scheduled report.</DialogDescription>
          </DialogHeader>
          {editingReport && (
            <div className="space-y-6 py-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="edit-title">Report Title *</Label>
                  <Input
                    id="edit-title"
                    value={editingReport.title}
                    onChange={(e) => setEditingReport({ ...editingReport, title: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-schedule">Schedule *</Label>
                  <Select
                    value={editingReport.schedule}
                    onValueChange={(value: any) => setEditingReport({ ...editingReport, schedule: value })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="daily">Daily</SelectItem>
                      <SelectItem value="weekly">Weekly</SelectItem>
                      <SelectItem value="monthly">Monthly</SelectItem>
                      <SelectItem value="quarterly">Quarterly</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-description">Description</Label>
                <Textarea
                  id="edit-description"
                  value={editingReport.description}
                  onChange={(e) => setEditingReport({ ...editingReport, description: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label>Surveys *</Label>
                <MultipleSelector
                  value={editingReport.survey_ids.map((id) => ({
                    value: id,
                    label: surveys.find((s) => s.id === id)?.title || id,
                  }))}
                  onChange={(options) => {
                    setEditingReport({ ...editingReport, survey_ids: options.map((o) => o.value) })
                  }}
                  defaultOptions={surveys.map((survey) => ({
                    value: survey.id,
                    label: survey.title,
                  }))}
                  placeholder="Select one or more surveys"
                  emptyIndicator="No surveys found."
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Report Type</Label>
                  <Select
                    value={editingReport.report_type}
                    onValueChange={(value: any) => setEditingReport({ ...editingReport, report_type: value })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="summary">Summary Report</SelectItem>
                      <SelectItem value="detailed">Detailed Analysis</SelectItem>
                      <SelectItem value="comparison">Comparison Report</SelectItem>
                      <SelectItem value="trend">Trend Analysis</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Format</Label>
                  <Select
                    value={editingReport.format}
                    onValueChange={(value: any) => setEditingReport({ ...editingReport, format: value })}
                  >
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
              </div>
              <div className="space-y-2">
                <Label>Email Recipients *</Label>
                {editingReport.recipients.map((recipient, index) => (
                  <div key={index} className="flex gap-2">
                    <Input
                      type="email"
                      placeholder="email@example.com"
                      value={recipient}
                      onChange={(e) => updateEditRecipient(index, e.target.value)}
                    />
                    {editingReport.recipients.length > 1 && (
                      <Button variant="outline" size="icon" onClick={() => removeEditRecipient(index)}>
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    )}
                  </div>
                ))}
                <Button variant="outline" size="sm" onClick={addEditRecipient} className="w-full">
                  <Plus className="w-4 h-4 mr-2" />
                  Add Recipient
                </Button>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsEditDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={updateScheduledReport}>Save Changes</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
