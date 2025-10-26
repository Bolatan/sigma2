"use client"

import { useState, useEffect, useTransition } from "react"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Download, Loader2, RefreshCw, Upload, X, Image as ImageIcon, Mail } from "lucide-react"
import { generateCustomReport, getReportDataForEditing, uploadReportLogo, getReportLogos, deleteReportLogo } from "@/app/admin/reports/actions"
import { sectionTitleMap } from "@/lib/utils"
import { RichTextEditor } from "./rich-text-editor"
import { toast } from "sonner"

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
  const [companyLogoUrl, setCompanyLogoUrl] = useState<string | null>(null)
  const [agencyLogoUrl, setAgencyLogoUrl] = useState<string | null>(null)
  const [isUploadingCompanyLogo, setIsUploadingCompanyLogo] = useState(false)
  const [isUploadingAgencyLogo, setIsUploadingAgencyLogo] = useState(false)
  const [emailRecipient, setEmailRecipient] = useState("")
  const [emailFormat, setEmailFormat] = useState<"pdf" | "pptx" | "excel">("pdf")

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

  useEffect(() => {
    if (!selectedSurvey) {
      setCompanyLogoUrl(null)
      setAgencyLogoUrl(null)
      return
    }

    const fetchLogos = async () => {
      const { data, error } = await getReportLogos(selectedSurvey)
      if (!error && data) {
        setCompanyLogoUrl(data.companyLogo || null)
        setAgencyLogoUrl(data.agencyLogo || null)
      }
    }
    fetchLogos()
  }, [selectedSurvey])

  useEffect(() => {
    if (!selectedSurvey || selectedSections.length === 0) {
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
              } else if (sectionKey === "raw_responses") {
                const responses = data[sectionKey];
                if (Array.isArray(responses)) {
                  newContent[sectionKey] = responses.map((resp, idx) => 
                    `Response ${idx + 1}:\n${JSON.stringify(resp, null, 2)}`
                  ).join('\n\n---\n\n');
                } else {
                  newContent[sectionKey] = JSON.stringify(responses, null, 2);
                }
              } else if (sectionKey === "question_analysis") {
                const analysis = data[sectionKey];
                newContent[sectionKey] = JSON.stringify(analysis, null, 2);
              } else {
                newContent[sectionKey] = JSON.stringify(data[sectionKey], null, 2);
              }
            } else {
              newContent[sectionKey] = ""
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

  const handleLogoUpload = async (logoType: "company" | "agency", file: File) => {
    if (!selectedSurvey) {
      toast.error("Please select a survey first")
      return
    }

    const setLoading = logoType === "company" ? setIsUploadingCompanyLogo : setIsUploadingAgencyLogo
    setLoading(true)

    try {
      const formData = new FormData()
      formData.append("file", file)

      const result = await uploadReportLogo(selectedSurvey, logoType, formData)

      if (result.error) {
        throw new Error(result.error)
      }

      if (result.data) {
        if (logoType === "company") {
          setCompanyLogoUrl(result.data.fullPath)
        } else {
          setAgencyLogoUrl(result.data.fullPath)
        }
        toast.success(`${logoType === "company" ? "Company" : "Agency"} logo uploaded successfully`)
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to upload logo")
    } finally {
      setLoading(false)
    }
  }

  const handleLogoDelete = async (logoType: "company" | "agency") => {
    if (!selectedSurvey) return

    try {
      const result = await deleteReportLogo(selectedSurvey, logoType)

      if (result.error) {
        throw new Error(result.error)
      }

      if (logoType === "company") {
        setCompanyLogoUrl(null)
      } else {
        setAgencyLogoUrl(null)
      }
      toast.success(`${logoType === "company" ? "Company" : "Agency"} logo removed`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete logo")
    }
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
      const result = await generateCustomReport(
        selectedSurvey, 
        selectedSections, 
        format, 
        editableContent,
        companyLogoUrl || undefined,
        agencyLogoUrl || undefined
      )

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
        toast.success("Report downloaded successfully")
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "An unexpected error occurred.")
      toast.error(err instanceof Error ? err.message : "Failed to generate report")
    } finally {
      setIsGenerating(false)
    }
  }

  const handleEmailReport = async () => {
    if (!selectedSurvey) {
      setError("Please select a survey.")
      toast.error("Please select a survey")
      return
    }
    if (selectedSections.length === 0) {
      setError("Please select at least one report section.")
      toast.error("Please select at least one report section")
      return
    }
    if (!emailRecipient) {
      setError("Please provide a recipient email address.")
      toast.error("Please provide a recipient email address")
      return
    }

    setIsGenerating(true)
    setError(null)

    const supabase = createClient()

    try {
      // Generate the report
      const result = await generateCustomReport(
        selectedSurvey, 
        selectedSections, 
        emailFormat, 
        editableContent,
        companyLogoUrl || undefined,
        agencyLogoUrl || undefined
      )

      if (result.error) {
        throw new Error(result.error)
      }

      if (!result.fileContent || !result.fileName || !result.mimeType) {
        throw new Error("Report generation failed - no file content")
      }

      // Convert base64 to buffer for upload
      const fileBuffer = Uint8Array.from(atob(result.fileContent), c => c.charCodeAt(0))

      // Upload to Supabase Storage
      const fileName = `email-reports/${Date.now()}-${result.fileName}`
      const { error: uploadError } = await supabase
        .storage
        .from('report-attachments')
        .upload(fileName, fileBuffer, {
          contentType: result.mimeType,
          cacheControl: '3600',
          upsert: false
        })

      if (uploadError) {
        throw new Error(`Failed to upload report: ${uploadError.message}`)
      }

      // Create a signed URL (valid for 5 minutes)
      const { data: signedUrlData, error: signedUrlError } = await supabase
        .storage
        .from('report-attachments')
        .createSignedUrl(fileName, 300)

      if (signedUrlError) {
        throw new Error(`Failed to create signed URL: ${signedUrlError.message}`)
      }

      // Prepare the email payload
      const emailPayload = {
        recipients: [emailRecipient],
        fileUrl: signedUrlData.signedUrl,
        reportTitle: `${surveys.find(s => s.id === selectedSurvey)?.title || 'Survey'} Report`
      }

      console.log('📤 Sending email with payload:', emailPayload)

      // Get Supabase configuration
      const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
      const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

      if (!supabaseUrl || !supabaseAnonKey) {
        throw new Error('Supabase configuration is missing. Check your environment variables.')
      }

      // Send email using direct fetch
      const response = await fetch(`${supabaseUrl}/functions/v1/send-report`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${supabaseAnonKey}`
        },
        body: JSON.stringify(emailPayload)
      })

      const responseData = await response.json()
      console.log('📥 Email function response:', responseData)

      if (!response.ok) {
        throw new Error(responseData.error || `Failed to send email: ${response.statusText}`)
      }

      // Clean up the file from storage
      await supabase
        .storage
        .from('report-attachments')
        .remove([fileName])

      toast.success(`Report sent successfully to ${emailRecipient}`)
      setEmailRecipient("") // Clear the email field
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Failed to send report"
      console.error('❌ Email error:', err)
      setError(errorMessage)
      toast.error(errorMessage)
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
        {/* Step 1: Select a Survey */}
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

        {/* Step 3: Edit Content */}
        <div className="space-y-4">
           <div className="flex items-center justify-between">
            <div>
              <Label className="font-bold">Step 3: Edit Report Content</Label>
              <p className="text-sm text-muted-foreground">
                Edit the content for the selected sections below.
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
            <Label className="font-bold">Step 4: Add Report Branding & Generate</Label>
            <p className="text-sm text-muted-foreground">
              Optionally add logos, then download or email your customized report.
            </p>
          </div>

          {/* Logo Upload Section */}
          {selectedSurvey && (
            <div className="bg-muted/30 rounded-lg p-4 space-y-4">
              <div className="flex items-center gap-2">
                <ImageIcon className="h-5 w-5 text-muted-foreground" />
                <Label className="font-medium">Report Branding (Optional)</Label>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Company Logo */}
                <div className="space-y-2">
                  <Label className="text-sm">Company Logo (Header - Top Left)</Label>
                  <div className="border-2 border-dashed rounded-lg p-4 text-center bg-background">
                    {companyLogoUrl ? (
                      <div className="space-y-2">
                        <div className="relative inline-block">
                          <img 
                            src={companyLogoUrl} 
                            alt="Company Logo" 
                            className="max-h-16 mx-auto"
                          />
                          <Button
                            variant="destructive"
                            size="icon"
                            className="absolute -top-2 -right-2 h-6 w-6"
                            onClick={() => handleLogoDelete("company")}
                          >
                            <X className="h-3 w-3" />
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <label className="cursor-pointer">
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/jpg,image/svg+xml"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0]
                            if (file) handleLogoUpload("company", file)
                          }}
                          disabled={isUploadingCompanyLogo}
                        />
                        <div className="flex flex-col items-center gap-2">
                          {isUploadingCompanyLogo ? (
                            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                          ) : (
                            <>
                              <Upload className="h-6 w-6 text-muted-foreground" />
                              <span className="text-xs text-muted-foreground">
                                Click to upload (PNG, JPG, SVG)
                              </span>
                            </>
                          )}
                        </div>
                      </label>
                    )}
                  </div>
                </div>

                {/* Agency Logo */}
                <div className="space-y-2">
                  <Label className="text-sm">Agency Logo (Footer - Bottom Right)</Label>
                  <div className="border-2 border-dashed rounded-lg p-4 text-center bg-background">
                    {agencyLogoUrl ? (
                      <div className="space-y-2">
                        <div className="relative inline-block">
                          <img 
                            src={agencyLogoUrl} 
                            alt="Agency Logo" 
                            className="max-h-16 mx-auto"
                          />
                          <Button
                            variant="destructive"
                            size="icon"
                            className="absolute -top-2 -right-2 h-6 w-6"
                            onClick={() => handleLogoDelete("agency")}
                          >
                            <X className="h-3 w-3" />
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <label className="cursor-pointer">
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/jpg,image/svg+xml"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0]
                            if (file) handleLogoUpload("agency", file)
                          }}
                          disabled={isUploadingAgencyLogo}
                        />
                        <div className="flex flex-col items-center gap-2">
                          {isUploadingAgencyLogo ? (
                            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                          ) : (
                            <>
                              <Upload className="h-6 w-6 text-muted-foreground" />
                              <span className="text-xs text-muted-foreground">
                                Click to upload (PNG, JPG, SVG)
                              </span>
                            </>
                          )}
                        </div>
                      </label>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {error && <p className="text-sm text-red-500">{error}</p>}
          
          {/* Download Buttons */}
          <div className="space-y-3">
            <Label className="text-sm font-medium">Download Report:</Label>
            <div className="flex flex-wrap gap-2">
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

          {/* Email Report Section */}
          <div className="space-y-3 pt-4 border-t">
            <Label className="text-sm font-medium">Or Email Report To:</Label>
            <div className="flex gap-2">
              <Input
                type="email"
                placeholder="recipient@example.com"
                value={emailRecipient}
                onChange={(e) => setEmailRecipient(e.target.value)}
                className="flex-1"
              />
              <Select value={emailFormat} onValueChange={(v) => setEmailFormat(v as any)}>
                <SelectTrigger className="w-[120px]">
                  <SelectValue placeholder="Format" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="pdf">PDF</SelectItem>
                  <SelectItem value="pptx">PPTX</SelectItem>
                  <SelectItem value="excel">Excel</SelectItem>
                </SelectContent>
              </Select>
              <Button
                onClick={handleEmailReport}
                disabled={isGenerating || !selectedSurvey || !emailRecipient || isFetchingData}
                className="min-w-[100px]"
              >
                {isGenerating ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Mail className="mr-2 h-4 w-4" />
                )}
                Send
              </Button>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
