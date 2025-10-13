"use client"

import { useState } from "react"
import { useToast } from "@/components/ui/use-toast"
import { generateCustomReport } from "@/app/admin/reports/actions"

interface ExportParams {
  surveyId: string
  sections: string[]
  format: "pdf" | "pptx" | "excel"
  editableContent: { [key: string]: string | undefined }
}

export function useReportExport() {
  const [isExporting, setIsExporting] = useState(false)
  const { toast } = useToast()

  const exportReport = async ({
    surveyId,
    sections,
    format,
    editableContent,
  }: ExportParams) => {
    setIsExporting(true)
    try {
      toast({
        title: "Generating Report",
        description: `Your ${format.toUpperCase()} report is being generated. This may take a moment.`,
      })

      const result = await generateCustomReport(
        surveyId,
        sections,
        format,
        editableContent
      )

      if (result.error) {
        throw new Error(result.error)
      }

      if (result.fileContent && result.fileName && result.mimeType) {
        // Create a link and trigger the download
        const link = document.createElement("a")
        link.href = `data:${result.mimeType};base64,${result.fileContent}`
        link.download = result.fileName
        document.body.appendChild(link)
        link.click()
        document.body.removeChild(link)

        toast({
          title: "Download Started",
          description: `Your report ${result.fileName} has started downloading.`,
        })
      }
    } catch (error) {
      console.error(`Failed to export ${format} report:`, error)
      toast({
        variant: "destructive",
        title: "Export Failed",
        description:
          error instanceof Error
            ? error.message
            : "An unexpected error occurred.",
      })
    } finally {
      setIsExporting(false)
    }
  }

  return { exportReport, isExporting }
}