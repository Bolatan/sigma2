"use client"

import { useState, useEffect, useTransition } from "react"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { Download, Loader2, RefreshCw } from "lucide-react"
import { generateCustomReport, getReportDataForEditing } from "@/app/admin/reports/actions"
import { sectionTitleMap } from "@/lib/utils"
import { RichTextEditor } from "./rich-text-editor"

interface Survey {
  id: string
  title: string
}

const allSections = Object.keys(sectionTitleMap)
const textOnlySections = ["executive_summary", "recommendations"];

export function ReportGenerator() {
  const [surveys, setSurveys] = useState<Survey[]>([])
  const [selectedSurvey, setSelectedSurvey] = useState<string | null>(null)
  const [selectedSections, setSelectedSections] = useState<string[]>([])
  const [isGenerating, setIsGenerating] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isFetchingData, startFetchingData] = useTransition();


  const [editableContent, setEditableContent] = useState<Record<string, string>>(
    Object.keys(sectionTitleMap).reduce((acc, key) => ({ ...acc, [key]: "" }), {}),
  )

  useEffect(() => {
    const fetchSurveys = async () => {
      const supabase = createClient()
      const { data, error } = await supabase.from("surveys").select("id, title").order('title', { ascending: true });
      if (error) {
        console.error("Error fetching surveys:", error)
        setError("Failed to fetch surveys.")
      } else {
        setSurveys(data)
      }
    }
    fetchSurveys()
  }, [])

  // Fetch data when survey or sections change
  useEffect(() => {
    if (!selectedSurvey || selectedSections.length === 0) {
      // Clear content if no survey or sections are selected
      setEditableContent(Object.keys(sectionTitleMap).reduce((acc, key) => ({ ...acc, [key]: "" }), {}));
      return;
    }

    const fetchDataForSections = () => {
      startFetchingData(async () => {
        setError(null);
        const { data, error } = await getReportDataForEditing(selectedSurvey, selectedSections);

        if (error) {
          setError(`Failed to fetch report data: ${error}`);
          return;
        }

        if (data) {
          const newContent: Record<string, string> = {};
          for (const sectionKey in sectionTitleMap) {
            if (data[sectionKey]) {
              if (textOnlySections.includes(sectionKey)) {
                newContent[sectionKey] = data[sectionKey];
              } else {
                // For data-driven sections, stringify the JSON
                newContent[sectionKey] = JSON.stringify(data[sectionKey], null, 2);
              }
            } else {
              newContent[sectionKey] = "" // Keep it empty if no data
            }
          }
          setEditableContent(newContent);
        }
      });
    };

    fetchDataForSections();
  }, [selectedSurvey, selectedSections]);


  const handleSectionToggle = (section: string) => {
    setSelectedSections((prev) =>
      prev.includes(section) ? prev.filter((s) => s !== section) : [...prev, section],
    )
  }

  const handleFullResultsToggle = (checked: boolean) => {
    const fullResultSections = ["question_analysis", "raw_responses"];
    if (checked) {
      setSelectedSections((prev) => [...new Set([...prev, ...fullResultSections])]);
    } else {
      setSelectedSections((prev) => prev.filter((s) => !fullResultSections.includes(s)));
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
          Select a survey, choose sections, edit content, and generate your report.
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
           <div className="flex items-center justify-between">
            <div>
              <Label className="font-bold">Step 3: Edit Report Content</Label>
              <p className="text-sm text-muted-foreground">
                Edit the content for the selected sections below. Data-driven sections are pre-populated as JSON.
              </p>
            </div>
             {isFetchingData && (
                <div className="flex items-center text-sm text-muted-foreground">
                  <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                  <span>Loading section data...</span>
                </div>
              )}
          </div>
          {selectedSections.map((sectionKey) => (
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
              disabled={isGenerating || !selectedSurvey || isFetchingData}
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
              disabled={isGenerating || !selectedSurvey || isFetchingData}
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
              disabled={isGenerating || !selectedSurvey || isFetchingData}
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