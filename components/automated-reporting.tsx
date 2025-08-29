"use client"

import { useState, useEffect } from "react"
import { createClient } from "@/lib/supabase/client"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
import { Clock, Mail, Plus, Trash2, Edit } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"

interface ScheduledReport {
  id: string
  title: string
  description: string
  reportType: "summary" | "detailed" | "comparison" | "trend"
  format: "pdf" | "excel" | "csv"
  schedule: "daily" | "weekly" | "monthly" | "quarterly"
  recipients: string[]
  isActive: boolean
  lastSent: string | null
  nextSend: string
  surveyIds: string[]
}

interface Survey {
  id: string
  title: string
}

export function AutomatedReporting() {
  const [scheduledReports, setScheduledReports] = useState<ScheduledReport[]>([])
  const [surveys, setSurveys] = useState<Survey[]>([])
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false)
  const [loading, setLoading] = useState(true)

  const [newReport, setNewReport] = useState({
    title: "",
    description: "",
    reportType: "summary" as const,
    format: "pdf" as const,
    schedule: "weekly" as const,
    recipients: [""],
    surveyIds: [] as string[],
  })

  useEffect(() => {
    fetchData()
  }, [])

  const fetchData = async () => {
    const supabase = createClient()

    try {
      // Fetch surveys
      const { data: surveysData } = await supabase.from("surveys").select("id, title")
      setSurveys(surveysData || [])

      // Mock scheduled reports data
      const mockReports: ScheduledReport[] = [
        {
          id: "1",
          title: "Weekly Customer Satisfaction Report",
          description: "Automated weekly summary of customer satisfaction metrics",
          reportType: "summary",
          format: "pdf",
          schedule: "weekly",
          recipients: ["client@example.com", "manager@example.com"],
          isActive: true,
          lastSent: "2024-01-15",
          nextSend: "2024-01-22",
          surveyIds: ["survey-1", "survey-2"],
        },
        {
          id: "2",
          title: "Monthly Detailed Analysis",
          description: "Comprehensive monthly analysis with detailed breakdowns",
          reportType: "detailed",
          format: "excel",
          schedule: "monthly",
          recipients: ["analytics@example.com"],
          isActive: true,
          lastSent: "2024-01-01",
          nextSend: "2024-02-01",
          surveyIds: ["survey-1"],
        },
        {
          id: "3",
          title: "Quarterly Comparison Report",
          description: "Quarterly comparison across all active surveys",
          reportType: "comparison",
          format: "pdf",
          schedule: "quarterly",
          recipients: ["executive@example.com"],
          isActive: false,
          lastSent: null,
          nextSend: "2024-04-01",
          surveyIds: ["survey-1", "survey-2", "survey-3"],
        },
      ]

      setScheduledReports(mockReports)
    } catch (error) {
      console.error("Error fetching data:", error)
    } finally {
      setLoading(false)
    }
  }

  const createScheduledReport = async () => {
    if (!newReport.title || newReport.recipients.filter(Boolean).length === 0) {
      alert("Please fill in all required fields")
      return
    }

    const report: ScheduledReport = {
      id: Date.now().toString(),
      title: newReport.title,
      description: newReport.description,
      reportType: newReport.reportType,
      format: newReport.format,
      schedule: newReport.schedule,
      recipients: newReport.recipients.filter(Boolean),
      isActive: true,
      lastSent: null,
      nextSend: getNextSendDate(newReport.schedule),
      surveyIds: newReport.surveyIds,
    }

    setScheduledReports((prev) => [report, ...prev])
    setIsCreateDialogOpen(false)
    setNewReport({
      title: "",
      description: "",
      reportType: "summary",
      format: "pdf",
      schedule: "weekly",
      recipients: [""],
      surveyIds: [],
    })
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

  const toggleReportStatus = (reportId: string) => {
    setScheduledReports((prev) =>
      prev.map((report) => (report.id === reportId ? { ...report, isActive: !report.isActive } : report)),
    )
  }

  const deleteReport = (reportId: string) => {
    setScheduledReports((prev) => prev.filter((report) => report.id !== reportId))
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
          <div className="text-center text-muted-foreground">Loading automated reports...</div>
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
              <CardTitle>Automated Reporting</CardTitle>
              <CardDescription>Schedule and manage automated report generation and delivery</CardDescription>
            </div>
            <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
              <DialogTrigger asChild>
                <Button>
                  <Plus className="w-4 h-4 mr-2" />
                  Schedule Report
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl">
                <DialogHeader>
                  <DialogTitle>Schedule New Report</DialogTitle>
                  <DialogDescription>
                    Create an automated report that will be generated and sent regularly
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-6">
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

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Report Type</Label>
                      <Select
                        value={newReport.reportType}
                        onValueChange={(value: any) => setNewReport({ ...newReport, reportType: value })}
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
                          <SelectItem value="excel">Excel</SelectItem>
                          <SelectItem value="csv">CSV</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label>Email Recipients *</Label>
                    {newReport.recipients.map((recipient, index) => (
                      <div key={index} className="flex gap-2">
                        <Input
                          placeholder="email@example.com"
                          value={recipient}
                          onChange={(e) => updateRecipient(index, e.target.value)}
                        />
                        {newReport.recipients.length > 1 && (
                          <Button variant="outline" size="sm" onClick={() => removeRecipient(index)}>
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        )}
                      </div>
                    ))}
                    <Button variant="outline" size="sm" onClick={addRecipient}>
                      <Plus className="w-4 h-4 mr-2" />
                      Add Recipient
                    </Button>
                  </div>

                  <div className="flex justify-end gap-2">
                    <Button variant="outline" onClick={() => setIsCreateDialogOpen(false)}>
                      Cancel
                    </Button>
                    <Button onClick={createScheduledReport}>Create Schedule</Button>
                  </div>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </CardHeader>
      </Card>

      {scheduledReports.length === 0 ? (
        <Card>
          <CardContent className="p-6">
            <div className="text-center space-y-4">
              <div className="text-muted-foreground">No scheduled reports configured</div>
              <Button onClick={() => setIsCreateDialogOpen(true)}>
                <Plus className="w-4 h-4 mr-2" />
                Create Your First Scheduled Report
              </Button>
            </div>
          </CardContent>
        </Card>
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
                      <Badge variant={report.isActive ? "default" : "secondary"}>
                        {report.isActive ? "Active" : "Paused"}
                      </Badge>
                    </div>
                    <CardDescription>{report.description}</CardDescription>
                  </div>
                  <div className="flex gap-2">
                    <Button variant="ghost" size="sm">
                      <Edit className="w-4 h-4" />
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => deleteReport(report.id)}>
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                  <div>
                    <span className="text-muted-foreground">Type:</span>
                    <div className="font-medium capitalize">{report.reportType}</div>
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
                    <div className="font-medium">{report.surveyIds.length} selected</div>
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4 text-sm text-muted-foreground">
                    <div className="flex items-center gap-1">
                      <Clock className="w-4 h-4" />
                      <span>Next: {new Date(report.nextSend).toLocaleDateString()}</span>
                    </div>
                    {report.lastSent && (
                      <div className="flex items-center gap-1">
                        <Mail className="w-4 h-4" />
                        <span>Last: {new Date(report.lastSent).toLocaleDateString()}</span>
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <Label htmlFor={`toggle-${report.id}`} className="text-sm">
                      {report.isActive ? "Active" : "Paused"}
                    </Label>
                    <Switch
                      id={`toggle-${report.id}`}
                      checked={report.isActive}
                      onCheckedChange={() => toggleReportStatus(report.id)}
                    />
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
