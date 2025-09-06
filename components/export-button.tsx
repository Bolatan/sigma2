"use client"

import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Download, FileText, FileSpreadsheet, FilePresentation, Loader2 } from "lucide-react"
import { useExport } from "@/lib/hooks/use-export"

interface ExportButtonProps {
  surveyId: string
  getReportHtml?: () => HTMLElement | null
}

export function ExportButton({ surveyId, getReportHtml }: ExportButtonProps) {
  const { isExporting, exportedFormat, exportReport } = useExport(surveyId)

  const getButtonContent = () => {
    if (isExporting) {
      return (
        <>
          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
          Exporting {exportedFormat}...
        </>
      )
    }
    return (
      <>
        <Download className="w-4 h-4 mr-2" />
        Export Results
      </>
    )
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" disabled={isExporting}>
          {getButtonContent()}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuItem onClick={() => exportReport("pdf", getReportHtml)}>
          <FileText className="w-4 h-4 mr-2" />
          Export as PDF
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => exportReport("excel")}>
          <FileSpreadsheet className="w-4 h-4 mr-2" />
          Export as Excel
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => exportReport("powerpoint")}>
          <FilePresentation className="w-4 h-4 mr-2" />
          Export as PowerPoint
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
