"use client"

import { useState, useEffect } from "react"
import { createClient } from "@/lib/supabase/client"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { Download, FileText, Calendar, Mail, Share2 } from "lucide-react"
import { generateExcelReport } from "@/app/admin/reports/actions"

export function ReportsPanel() {
  const [surveys, setSurveys] = useState<Array<{ id: string; title: string }>>([])
  const [selectedSurvey, setSelectedSurvey] = useState<string>("")
  const [generating, setGenerating] = useState(false)

  useEffect(() => {
    fetchSurveys()
  }, [])

  const fetchSurveys = async () => {
    const supabase = createClient()
    // Assuming the user is an admin and can see all surveys.
    // You might want to adjust this based on the user's role.
    const { data, error } = await supabase.from("surveys").select("id, title")

    if (!error && data) {
      setSurveys(data)
      if (data.length > 0) {
        setSelectedSurvey(data[0].id)
      }
    } else if (error) {
      console.error("Error fetching surveys:", error)
    }
  }

  const handleGenerateExcel = async () => {
    if (!selectedSurvey) {
      alert("Please select a survey first.")
      return
    }

    setGenerating(true)
    try {
      const result = await generateExcelReport(selectedSurvey)

      if (result.error) {
        throw new Error(result.error)
      }

      if (result.data) {
        // Create a link to download the file
        const link = document.createElement("a")
        link.href = `data:application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;base64,${result.data.fileContent}`
        link.download = result.data.fileName
        document.body.appendChild(link)
        link.click()
        document.body.removeChild(link)
      }
    } catch (error) {
      console.error("Failed to generate report:", error)
      alert(`Failed to generate report: ${error instanceof Error ? error.message : String(error)}`)
    } finally {
      setGenerating(false)
    }
  }


  const getStatusColor = (status: string) => {
    // This can be used if you store report history in the DB
    switch (status) {
      case "ready":
        return "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300"
      default:
        return "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-300"
    }
  }

  const getFormatIcon = (format: string) => {
    // This can be used if you store report history in the DB
    switch (format) {
      case "excel":
        return <Download className="w-4 h-4" />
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
                  {surveys.length > 0 ? (
                    surveys.map((survey) => (
                      <SelectItem key={survey.id} value={survey.id}>
                        {survey.title}
                      </SelectItem>
                    ))
                  ) : (
                    <SelectItem value="no-surveys" disabled>
                      No surveys found
                    </SelectItem>
                  )}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              onClick={() => alert("PDF report generation is not yet implemented.")}
              disabled={!selectedSurvey || generating}
              variant="outline"
            >
              <FileText className="w-4 h-4 mr-2" />
              Summary PDF
            </Button>
            <Button
              onClick={handleGenerateExcel}
              disabled={!selectedSurvey || generating}
              variant="outline"
            >
              <Download className="w-4 h-4 mr-2" />
              Detailed Excel
            </Button>
            <Button
              onClick={() => alert("Comparison report generation is not yet implemented.")}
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

      {/* The sections for Recent and Scheduled reports can be implemented later */}
      {/* For now, we are focusing on direct download */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Recent Reports</CardTitle>
              <CardDescription>Download and manage your generated reports</CardDescription>
            </div>
            <Button variant="outline" size="sm" disabled>
              <Mail className="w-4 h-4 mr-2" />
              Schedule Email
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8 text-muted-foreground">Report history is not yet available.</div>
        </CardContent>
      </Card>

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
