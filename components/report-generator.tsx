"use client"

import { useState, useEffect } from "react"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { Download, Loader2 } from "lucide-react"
import { generateCustomReport } from "@/app/admin/reports/actions"
import { sectionTitleMap } from "@/lib/utils"
import { RichTextEditor } from "./rich-text-editor"

interface Survey {
  id: string
  title: string
}

const allSections = Object.keys(sectionTitleMap)

export function ReportGenerator() {
  const [surveys, setSurveys] = useState<Survey[]>([])
  const [selectedSurvey, setSelectedSurvey] = useState<string | null>(null)
  const [selectedSections, setSelectedSections] = useState<string[]>([])
  const [isGenerating, setIsGenerating] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [editableContent, setEditableContent] = useState<Record<string, string>>(
    Object.keys(sectionTitleMap).reduce((acc, key) => ({ ...acc, [key]: "" }), {}),
  )

  useEffect(() => {
    const fetchSurveys = async () => {
      const supabase = createClient()
      const { data, error } = await supabase.from("surveys").select("id, title")
      if (error) {
        console.error("Error fetching surveys:", error)
      } else {
        setSurveys(data)
      }
    }
    fetchSurveys()
  }, [])

  const handleSectionToggle = (section: string) => {
    setSelectedSections((prev) =>
      prev.includes(section) ? prev.filter((s) => s !== section) : [...prev, section],
    )
  }

  const handleFullResultsToggle = (checked: boolean) => {
    if (checked) {
      setSelectedSections((prev) => [...new Set([...prev, "question_analysis", "raw_responses"])]);
    } else {
      setSelectedSections((prev) => prev.filter((s) => s !== "question_analysis" && s !== "raw_responses"));
    }
  };

  const handleContentChange = (section: string, content: string) => {
    setEditableContent((prev) => ({ ...prev, [section]: content }))
  }

  const handleGenerateReport = async (format: "pptx" | "pdf" | "excel") => {
    if (!selectedSurvey) {
      setError("Please select a survey.")
      return
    }
    if (selectedSections.length === 0) {
      setError("Please select at least one report section.")
      return
    }

    setIsGenerating(true)
    setError(null)

    try {
      const result = await generateCustomReport(selectedSurvey, selectedSections, format, editableContent)

      if (result.error) {
        throw new Error(result.error)
      }

      if (result.fileContent && result.fileName && result.mimeType) {
        const link = document.createElement("a")
        link.href = `data:${result.mimeType};base64,${result.fileContent}`
        link.download = result.fileName
        document.body.appendChild(link)
        link.click()
        document.body.removeChild(link)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "An unexpected error occurred.")
    } finally {
      setIsGenerating(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Custom Report Generator</CardTitle>
        <CardDescription>
          Select a survey, choose the sections to include, and generate your report in various formats.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Step 1: Select Survey */}
        <div className="space-y-2">
          <Label className="font-bold">Step 1: Select a Survey</Label>
          <Select value={selectedSurvey ?? ""} onValueChange={setSelectedSurvey}>
            <SelectTrigger>
              <SelectValue placeholder="Choose a survey..." />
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

        {/* Step 2: Customize Sections */}
        <div className="space-y-4">
          <div>
            <Label className="font-bold">Step 2: Customize Report Sections</Label>
            <p className="text-sm text-muted-foreground">
              Select the sections you want to include in the final report.
            </p>
          </div>
          <div className="space-y-4">
            <div className="flex items-center space-x-2 p-4 bg-muted/50 rounded-lg">
              <Checkbox
                id="full_results"
                checked={selectedSections.includes("question_analysis") && selectedSections.includes("raw_responses")}
                onCheckedChange={(checked) => handleFullResultsToggle(checked as boolean)}
              />
              <Label htmlFor="full_results" className="text-base font-bold">
                {sectionTitleMap["full_results"]}
              </Label>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4 pt-4">
              {allSections
                .filter((sectionKey) => sectionKey !== "full_results")
                .map((sectionKey) => (
                <div key={sectionKey} className="flex items-center space-x-2">
                  <Checkbox
                    id={sectionKey}
                    checked={selectedSections.includes(sectionKey)}
                    onCheckedChange={() => handleSectionToggle(sectionKey)}
                  />
                  <Label
                    htmlFor={sectionKey}
                    className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                  >
                    {sectionTitleMap[sectionKey as keyof typeof sectionTitleMap]}
                  </Label>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Step 3: Add Custom Content */}
        <div className="space-y-4">
          <div>
            <Label className="font-bold">Step 3: Add Custom Content (Optional)</Label>
            <p className="text-sm text-muted-foreground">
              Provide an executive summary and recommendations to be included in the report. Only editable sections are shown here.
            </p>
          </div>
          {selectedSections
            .filter(
              (sectionKey) =>
                ["executive_summary", "recommendations", "regional_outlet_findings", "challenges_improvement_opportunities"].includes(sectionKey)
            )
            .map((sectionKey) => (
              <div key={sectionKey} className="space-y-2">
                <Label htmlFor={sectionKey}>
                  {sectionTitleMap[sectionKey as keyof typeof sectionTitleMap]}
                </Label>
                <RichTextEditor
                  value={editableContent[sectionKey]}
                  onChange={(content) => handleContentChange(sectionKey, content)}
                  placeholder={`Enter content for ${
                    sectionTitleMap[sectionKey as keyof typeof sectionTitleMap]
                  }...`}
                />
              </div>
            ))}
        </div>

        {/* Step 4: Generate Report */}
        <div className="space-y-4">
          <div>
            <Label className="font-bold">Step 4: Generate Report</Label>
            <p className="text-sm text-muted-foreground">Click to download your customized report.</p>
          </div>
          {error && <p className="text-sm text-red-500">{error}</p>}
          <div className="flex flex-wrap gap-2">
            <Button
              onClick={() => handleGenerateReport("pptx")}
              disabled={isGenerating || !selectedSurvey}
              className="min-w-[120px]"
            >
              {isGenerating ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Download className="mr-2 h-4 w-4" />
              )}
              PPTX
            </Button>
            <Button
              onClick={() => handleGenerateReport("pdf")}
              disabled={isGenerating || !selectedSurvey}
              className="min-w-[120px]"
            >
              {isGenerating ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Download className="mr-2 h-4 w-4" />
              )}
              PDF
            </Button>
            <Button
              onClick={() => handleGenerateReport("excel")}
              disabled={isGenerating || !selectedSurvey}
              className="min-w-[120px]"
            >
              {isGenerating ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Download className="mr-2 h-4 w-4" />
              )}
              Excel
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}