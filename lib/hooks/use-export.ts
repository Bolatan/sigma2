"use client"

import { useState } from "react"
import { generateExcelReport, generatePowerPointReport } from "@/app/admin/reports/actions"
import { downloadFile } from "@/lib/utils"
import { toast } from "sonner"
import jsPDF from "jspdf"
import html2canvas from "html2canvas"

type ExportFormat = "excel" | "pdf" | "powerpoint"

export function useExport(surveyId: string) {
  const [isExporting, setIsExporting] = useState(false)
  const [exportedFormat, setExportedFormat] = useState<ExportFormat | null>(null)

  const exportReport = async (format: ExportFormat, getReportHtml?: () => HTMLElement | null) => {
    if (isExporting) return

    setIsExporting(true)
    setExportedFormat(format)
    toast.info(`Exporting ${format.toUpperCase()} report...`)

    try {
      let result

      if (format === "pdf") {
        if (!getReportHtml) {
          throw new Error("getReportHtml function is required for PDF export.")
        }
        const reportElement = getReportHtml()
        if (!reportElement) {
          throw new Error("Could not find the report element to capture.")
        }

        const canvas = await html2canvas(reportElement)
        const imgData = canvas.toDataURL("image/png")
        const pdf = new jsPDF("p", "mm", "a4")
        const pdfWidth = pdf.internal.pageSize.getWidth()
        const pdfHeight = (canvas.height * pdfWidth) / canvas.width
        pdf.addImage(imgData, "PNG", 0, 0, pdfWidth, pdfHeight)
        pdf.save(`${surveyId}_report.pdf`)
        toast.success("Report exported successfully!")
        setIsExporting(false)
        setExportedFormat(null)
        return
      }
      switch (format) {
        case "excel":
          result = await generateExcelReport(surveyId)
          break
        case "powerpoint":
          result = await generatePowerPointReport(surveyId)
          break
        default:
          throw new Error(`Unsupported export format: ${format}`)
      }

      if (result.error) {
        throw new Error(result.error)
      }

      if (result.data) {
        downloadFile(result.data.fileContent, result.data.fileName)
        toast.success("Report exported successfully!")
      }
    } catch (error) {
      console.error(`Failed to export ${format} report:`, error)
      toast.error(`Failed to export ${format} report.`)
    } finally {
      setIsExporting(false)
      setExportedFormat(null)
    }
  }

  return {
    isExporting,
    exportedFormat,
    exportReport,
  }
}
