"use server"

import { createClient, createServiceRoleClient } from "@/lib/supabase/server"
import { generateCustomReport } from "@/app/admin/reports/actions"
import { reportTypeToSectionsMap } from "@/lib/utils"
import { logUserAction } from "@/lib/server/audit-log"

// Helper to decode Base64
const fromBase64 = (str: string) => {
  if (typeof Buffer !== "undefined") {
    return Buffer.from(str, "base64")
  } else {
    const binaryStr = atob(str)
    const len = binaryStr.length
    const bytes = new Uint8Array(len)
    for (let i = 0; i < len; i++) {
      bytes[i] = binaryStr.charCodeAt(i)
    }
    return bytes
  }
}

export async function sendScheduledReportNow(
  reportId: string,
): Promise<{ success: boolean; error?: string }> {
  const supabase = createClient()
  const supabaseAdmin = createServiceRoleClient()

  // Ensure the admin client is available
  if (!supabaseAdmin) {
    const errorMessage = "Server configuration error: Service role client is unavailable."
    console.error(errorMessage)
    return { success: false, error: errorMessage }
  }

  let reportFilePath: string | null = null

  try {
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

    const surveyId = report.survey_ids[0]

    // 2. Generate report
    const sections = reportTypeToSectionsMap[report.report_type]
    if (!sections) {
      throw new Error(`Invalid report type: ${report.report_type}`)
    }
    const format = report.format
    if (format !== "pdf" && format !== "excel" && format !== "pptx") {
       throw new Error(`Format "${format}" is not supported for 'Send Now'.`)
    }
    const editableContent = { executive_summary: "", recommendations: "" }
    const reportResult = await generateCustomReport(surveyId, sections, format, editableContent)

    if (reportResult.error) {
      if (reportResult.error.includes("No data available")) {
        console.log(`Skipping scheduled report ${reportId}: ${reportResult.error}`)
        // Not a fatal error, just no data. Return success to stop the process gracefully.
        return { success: true }
      }
      throw new Error(`Failed to generate report: ${reportResult.error}`)
    }
    if (!reportResult.fileContent || !reportResult.fileName || !reportResult.mimeType) {
      throw new Error("Report generation succeeded but returned no file content.")
    }

    // 3. Upload report to a private storage bucket
    const fileContentBuffer = fromBase64(reportResult.fileContent)
    reportFilePath = `scheduled-reports/${reportId}-${Date.now()}-${reportResult.fileName}`
    const { error: uploadError } = await supabaseAdmin.storage
      .from("report-attachments")
      .upload(reportFilePath, fileContentBuffer, {
        contentType: reportResult.mimeType,
        upsert: true,
      })

    if (uploadError) throw new Error(`Failed to upload report to storage: ${uploadError.message}`)

    // 4. Create a short-lived signed URL for the attachment
    const { data: signedUrlData, error: signedUrlError } = await supabaseAdmin.storage
      .from("report-attachments")
      .createSignedUrl(reportFilePath, 300) // 5 minutes validity

    if (signedUrlError) throw new Error(`Failed to create signed URL: ${signedUrlError.message}`)

    // 5. Trigger email sending via Edge Function with the URL
    const functionUrl = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/send-report`
    console.log(`Attempting to invoke Edge Function at: ${functionUrl}`)
    const functionResponse = await fetch(functionUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`,
      },
      body: JSON.stringify({
        recipients: report.recipients,
        fileName: reportResult.fileName,
        fileUrl: signedUrlData.signedUrl,
        reportTitle: report.title,
      }),
    })

    if (!functionResponse.ok) {
      const errorText = await functionResponse.text()
      throw new Error(
        `Failed to trigger email function (${functionResponse.status}): ${errorText}`,
      )
    }

    // 6. Update the 'last_sent' timestamp
    const { error: updateError } = await supabase
      .from("scheduled_reports")
      .update({ last_sent: new Date().toISOString() })
      .eq("id", reportId)

    if (updateError) {
      console.error(`Failed to update last_sent for report ${reportId}:`, updateError)
    }

    await logUserAction("send_scheduled_report_now", {
      report_id: reportId,
    })

    return { success: true }
  } catch (error) {
    console.error("Error sending scheduled report:", error)
    return { success: false, error: error instanceof Error ? error.message : "An unexpected error occurred." }
  } finally {
    // 7. Clean up the uploaded file from storage regardless of success or failure
    if (reportFilePath) {
      const { error: removeError } = await supabaseAdmin.storage
        .from("report-attachments")
        .remove([reportFilePath])
      if (removeError) {
        console.error(`Failed to clean up report file ${reportFilePath}:`, removeError.message)
      }
    }
  }
}