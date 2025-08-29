"use client"

import { useState, useEffect } from "react"
import { createClient } from "@/lib/supabase/client"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { Download, FileText, Calendar, Mail, Share2 } from "lucide-react"

interface Report {
  id: string
  title: string
  type: "summary" | "detailed" | "comparison"
  format: "pdf" | "excel" | "csv"
  createdAt: string
  status: "generating" | "ready" | "failed"
}

export function ReportsPanel() {
  const [surveys, setSurveys] = useState<Array<{ id: string; title: string }>>([])
  const [selectedSurvey, setSelectedSurvey] = useState<string>("")
  const [reports, setReports] = useState<Report[]>([])
  const [generating, setGenerating] = useState(false)

  useEffect(() => {
    fetchSurveys()
    // Mock reports data
    setReports([
      {
        id: "1",
        title: "Customer Satisfaction Summary",
        type: "summary",
        format: "pdf",
        createdAt: "2024-01-15",
        status: "ready",
      },
      {
        id: "2",
        title: "Detailed Response Analysis",
        type: "detailed",
        format: "excel",
        createdAt: "2024-01-14",
        status: "ready",
      },
      {
        id: "3",
        title: "Monthly Comparison Report",
        type: "comparison",
        format: "pdf",
        createdAt: "2024-01-13",
        status: "generating",
      },
    ])
  }, [])

  const fetchSurveys = async () => {
    const supabase = createClient()
    const { data: user } = await supabase.auth.getUser()

    if (!user.user) return

    const { data, error } = await supabase.from("surveys").select("id, title").eq("client_id", user.user.id)

    if (!error && data) {
      setSurveys(data)
    }
  }

  const generateReport = async (type: "summary" | "detailed" | "comparison", format: "pdf" | "excel" | "csv") => {
    if (!selectedSurvey) return

    setGenerating(true)

    // Simulate report generation
    setTimeout(() => {
      const newReport: Report = {
        id: Date.now().toString(),
        title: `${type.charAt(0).toUpperCase() + type.slice(1)} Report - ${new Date().toLocaleDateString()}`,
        type,
        format,
        createdAt: new Date().toISOString().split("T")[0],
        status: "ready",
      }
      setReports((prev) => [newReport, ...prev])
      setGenerating(false)
    }, 3000)
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case "ready":
        return "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300"
      case "generating":
        return "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300"
      case "failed":
        return "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300"
      default:
        return "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-300"
    }
  }

  const getFormatIcon = (format: string) => {
    switch (format) {
      case "pdf":
        return <FileText className="w-4 h-4" />
      case "excel":
        return <FileText className="w-4 h-4" />
      case "csv":
        return <FileText className="w-4 h-4" />
      default:
        return <FileText className="w-4 h-4" />
    }
  }

  return (
    <div className="space-y-6">
      {/* Generate New Report */}
      <Card>
        <CardHeader>
          <CardTitle>Generate New Report</CardTitle>
          <CardDescription>Create custom reports for your survey data</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Select Survey</label>
              <Select value={selectedSurvey} onValueChange={setSelectedSurvey}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose a survey" />
                </SelectTrigger>
                <SelectContent>
                  {surveys.map((survey) => (
                    <SelectItem key={survey.id} value={survey.id}>
                      {survey.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              onClick={() => generateReport("summary", "pdf")}
              disabled={!selectedSurvey || generating}
              variant="outline"
            >
              <FileText className="w-4 h-4 mr-2" />
              Summary PDF
            </Button>
            <Button
              onClick={() => generateReport("detailed", "excel")}
              disabled={!selectedSurvey || generating}
              variant="outline"
            >
              <Download className="w-4 h-4 mr-2" />
              Detailed Excel
            </Button>
            <Button
              onClick={() => generateReport("comparison", "pdf")}
              disabled={!selectedSurvey || generating}
              variant="outline"
            >
              <Calendar className="w-4 h-4 mr-2" />
              Comparison Report
            </Button>
          </div>

          {generating && (
            <div className="text-sm text-muted-foreground">Generating report... This may take a few moments.</div>
          )}
        </CardContent>
      </Card>

      {/* Recent Reports */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Recent Reports</CardTitle>
              <CardDescription>Download and manage your generated reports</CardDescription>
            </div>
            <Button variant="outline" size="sm">
              <Mail className="w-4 h-4 mr-2" />
              Schedule Email
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {reports.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">No reports generated yet</div>
          ) : (
            <div className="space-y-4">
              {reports.map((report) => (
                <div key={report.id} className="flex items-center justify-between p-4 border rounded-lg">
                  <div className="flex items-center gap-3">
                    {getFormatIcon(report.format)}
                    <div>
                      <div className="font-medium">{report.title}</div>
                      <div className="text-sm text-muted-foreground">
                        Created on {new Date(report.createdAt).toLocaleDateString()}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge className={getStatusColor(report.status)}>{report.status}</Badge>
                    {report.status === "ready" && (
                      <div className="flex gap-1">
                        <Button variant="ghost" size="sm">
                          <Download className="w-4 h-4" />
                        </Button>
                        <Button variant="ghost" size="sm">
                          <Share2 className="w-4 h-4" />
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Scheduled Reports */}
      <Card>
        <CardHeader>
          <CardTitle>Scheduled Reports</CardTitle>
          <CardDescription>Automatically generated reports sent to your email</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8 text-muted-foreground">
            <Calendar className="w-12 h-12 mx-auto mb-4 opacity-50" />
            <p>No scheduled reports configured</p>
            <Button variant="outline" className="mt-4 bg-transparent">
              <Calendar className="w-4 h-4 mr-2" />
              Set Up Scheduled Reports
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
