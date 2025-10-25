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

  if (!supabaseAdmin) {
    const errorMessage = "Server configuration error: Service role client is unavailable."
    console.error(errorMessage)
    return { success: false, error: errorMessage }
  }

  let reportFilePath: string | null = null

  try {
    // 1️⃣ Fetch the scheduled report configuration
    const { data: report, error: fetchError } = await supabase
      .from("scheduled_reports")
      .select("*")
      .eq("id", reportId)
      .single()

    if (fetchError) throw new Error(`Failed to fetch scheduled report: ${fetchError.message}`)
    if (!report) throw new Error(`Scheduled report with ID ${reportId} not found.`)

    console.log("Raw recipients from DB:", report.recipients)
    if (!report.recipients) throw new Error("Scheduled report has no recipients configured.")

    let recipients = report.recipients
    if (typeof recipients === "string") {
      try {
        recipients = JSON.parse(recipients)
        console.log("Parsed recipients:", recipients)
      } catch {
        throw new Error("Invalid recipients format - could not parse JSON")
      }
    }

    if (!Array.isArray(recipients)) throw new Error("Recipients must be an array")
    if (recipients.length === 0) throw new Error("Recipients array is empty")

    if (!report.survey_ids || report.survey_ids.length === 0) {
      throw new Error("Scheduled report has no associated surveys.")
    }

    const surveyId = report.survey_ids[0]

    // 2️⃣ Generate report
    const sections = reportTypeToSectionsMap[report.report_type]
    if (!sections) throw new Error(`Invalid report type: ${report.report_type}`)

    const format = report.format
    if (!["pdf", "excel", "pptx"].includes(format)) {
      throw new Error(`Format "${format}" is not supported for 'Send Now'.`)
    }

    const editableContent = { executive_summary: "", recommendations: "" }
    const reportResult = await generateCustomReport(surveyId, sections, format, editableContent)

    if (reportResult.error) {
      if (reportResult.error.includes("No data available")) {
        console.log(`Skipping scheduled report ${reportId}: ${reportResult.error}`)
        return { success: true }
      }
      throw new Error(`Failed to generate report: ${reportResult.error}`)
    }

    if (!reportResult.fileContent || !reportResult.fileName || !reportResult.mimeType) {
      throw new Error("Report generation succeeded but returned no file content.")
    }

    // 3️⃣ Upload report to storage
    const fileContentBuffer = fromBase64(reportResult.fileContent)
    reportFilePath = `scheduled-reports/${reportId}-${Date.now()}-${reportResult.fileName}`
    const { error: uploadError } = await supabaseAdmin.storage
      .from("report-attachments")
      .upload(reportFilePath, fileContentBuffer, {
        contentType: reportResult.mimeType,
        upsert: true,
      })

    if (uploadError) throw new Error(`Failed to upload report to storage: ${uploadError.message}`)

    // 4️⃣ Generate signed download URL
    const { data: signedUrlData, error: signedUrlError } = await supabaseAdmin.storage
      .from("report-attachments")
      .createSignedUrl(reportFilePath, 300) // expires in 5 minutes

    if (signedUrlError) throw new Error(`Failed to create signed URL: ${signedUrlError.message}`)

    // 5️⃣ Trigger the Supabase Edge Function (send-report)
    const projectRef = process.env.NEXT_PUBLIC_SUPABASE_URL?.match(/https:\/\/(.*?)\.supabase\.co/)?.[1]
    if (!projectRef) throw new Error("Could not parse project ref from SUPABASE_URL")

    console.log("Triggering send-report Edge Function...")
    const response = await fetch(`https://${projectRef}.functions.supabase.co/send-report`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`,
      },
      body: JSON.stringify({
        recipients,
        fileUrl: signedUrlData.signedUrl,
        reportTitle: report.title,
      }),
    })

    const resultText = await response.text()

    if (!response.ok) {
      console.error("send-report failed:", response.status, resultText)
      throw new Error(`Failed to trigger email function: ${response.status} ${resultText}`)
    }

    console.log("send-report success:", resultText)

    // 6️⃣ Update last_sent timestamp
    const { error: updateError } = await supabase
      .from("scheduled_reports")
      .update({ last_sent: new Date().toISOString() })
      .eq("id", reportId)

    if (updateError) {
      console.error(`Failed to update last_sent for report ${reportId}:`, updateError)
    }

    await logUserAction("send_scheduled_report_now", { report_id: reportId })

    return { success: true }
  } catch (error) {
    console.error("Error sending scheduled report:", error)
    return { success: false, error: error instanceof Error ? error.message : "Unexpected error." }
  } finally {
    // 7️⃣ Always clean up uploaded file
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
