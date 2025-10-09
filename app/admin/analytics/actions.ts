"use server"

import { createClient } from "@/lib/supabase/server"
import { generateCustomReport } from "@/app/admin/reports/actions"
import { reportTypeToSectionsMap } from "@/lib/utils"

export async function sendScheduledReportNow(
  reportId: string,
): Promise<{ success: boolean; error?: string }> {
  try {
    const supabase = createClient()

    // 1. Fetch the scheduled report configuration
    const { data: report, error: fetchError } = await supabase
      .from("scheduled_reports")
      .select("*")
      .eq("id", reportId)
      .single()

    if (fetchError) {
      throw new Error(`Failed to fetch scheduled report: ${fetchError.message}`)
    }

    if (!report) {
      throw new Error(`Scheduled report with ID ${reportId} not found.`)
    }

    if (!report.survey_ids || report.survey_ids.length === 0) {
      throw new Error("Scheduled report has no associated surveys.")
    }

    // For now, we'll only use the first survey.
    const surveyId = report.survey_ids[0]

    // 2. Map report_type to sections
    const sections = reportTypeToSectionsMap[report.report_type]
    if (!sections) {
      throw new Error(`Invalid report type: ${report.report_type}`)
    }

    // 3. Map format and generate report
    const format = report.format
    if (format !== "pdf" && format !== "excel") {
      throw new Error(`Format "${format}" is not supported for 'Send Now'. Only PDF and Excel are supported.`)
    }

    // The 'generateCustomReport' action expects editable content, which we don't have for scheduled reports.
    // We pass empty values, and the generator will correctly produce sections without this content.
    const editableContent = { executive_summary: "", recommendations: "" }

    const reportResult = await generateCustomReport(surveyId, sections, format, editableContent)

    if (reportResult.error) {
      throw new Error(`Failed to generate report: ${reportResult.error}`)
    }

    if (!reportResult.fileContent || !reportResult.fileName || !reportResult.mimeType) {
      throw new Error("Report generation succeeded but returned no file content.")
    }

    // 4. Trigger email sending via a Supabase Edge Function
    const { error: functionError } = await supabase.functions.invoke("send-report", {
      body: {
        recipients: report.recipients,
        fileName: reportResult.fileName,
        fileContent: reportResult.fileContent, // Already base64
        mimeType: reportResult.mimeType,
        reportTitle: report.title,
      },
    })

    if (functionError) {
      throw new Error(`Failed to trigger email function: ${functionError.message}`)
    }

    // 5. Update the 'last_sent' timestamp
    const { error: updateError } = await supabase
      .from("scheduled_reports")
      .update({ last_sent: new Date().toISOString() })
      .eq("id", reportId)

    if (updateError) {
      // Log the error but don't fail the whole operation, as the report was already sent.
      console.error(`Failed to update last_sent for report ${reportId}:`, updateError)
    }

    return { success: true }
  } catch (error) {
    console.error("Error sending scheduled report:", error)
    return { success: false, error: error instanceof Error ? error.message : "An unexpected error occurred." }
  }
}