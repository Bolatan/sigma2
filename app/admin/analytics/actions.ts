"use server"

import { createClient, createServiceRoleClient } from "@/lib/supabase/server"
import { generateCustomReport } from "@/app/admin/reports/actions"
import { reportTypeToSectionsMap } from "@/lib/utils"
import { logUserAction } from "@/lib/server/audit-log"

// ✅ Helper to decode Base64 strings into byte arrays (works in Node & Edge)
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
    // 1️⃣ Fetch scheduled report
    const { data: report, error: fetchError } = await supabase
      .from("scheduled_reports")
      .select("*")
      .eq("id", reportId)
      .single()

    if (fetchError) throw new Error(`Failed to fetch scheduled report: ${fetchError.message}`)
    if (!report) throw new Error(`Scheduled report with ID ${reportId} not found.`)

    // 2️⃣ Parse recipients
    console.log("📋 Raw recipients from DB:", report.recipients)
    if (!report.recipients) throw new Error("Scheduled report has no recipients configured.")

    let recipients = report.recipients
    if (typeof recipients === "string") {
      try {
        recipients = JSON.parse(recipients)
      } catch {
        throw new Error("Invalid recipients format - could not parse JSON.")
      }
    }

    if (!Array.isArray(recipients) || recipients.length === 0) {
      throw new Error("Recipients must be a non-empty array.")
    }

    console.log("✅ Validated recipients:", recipients)

    // 3️⃣ Validate survey IDs
    if (!report.survey_ids || report.survey_ids.length === 0)
      throw new Error("Scheduled report has no associated surveys.")

    const surveyId = report.survey_ids[0]

    // 4️⃣ Generate report file
    const sections = reportTypeToSectionsMap[report.report_type]
    if (!sections) throw new Error(`Invalid report type: ${report.report_type}`)

    const format = report.format
    if (!["pdf", "excel", "pptx"].includes(format))
      throw new Error(`Unsupported report format: ${format}`)

    const editableContent = { executive_summary: "", recommendations: "" }

    const reportResult = await generateCustomReport(surveyId, sections, format, editableContent)

    if (reportResult.error) {
      if (reportResult.error.includes("No data available")) {
        console.log(`⚠️ Skipping scheduled report ${reportId}: ${reportResult.error}`)
        return { success: true }
      }
      throw new Error(`Failed to generate report: ${reportResult.error}`)
    }

    if (!reportResult.fileContent || !reportResult.fileName || !reportResult.mimeType)
      throw new Error("Report generation succeeded but returned no file content.")

    // 5️⃣ Upload to Supabase Storage
    const fileContentBuffer = fromBase64(reportResult.fileContent)
    reportFilePath = `scheduled-reports/${reportId}-${Date.now()}-${reportResult.fileName}`

    const { error: uploadError } = await supabaseAdmin.storage
      .from("report-attachments")
      .upload(reportFilePath, fileContentBuffer, {
        contentType: reportResult.mimeType,
        upsert: true,
      })

    if (uploadError) throw new Error(`Failed to upload report: ${uploadError.message}`)

    console.log("✅ Uploaded report to storage:", reportFilePath)

    // 6️⃣ Create signed URL (5 minutes)
    const { data: signedUrlData, error: signedUrlError } = await supabaseAdmin.storage
      .from("report-attachments")
      .createSignedUrl(reportFilePath, 300)

    if (signedUrlError) throw new Error(`Failed to create signed URL: ${signedUrlError.message}`)

    console.log("🔗 Signed URL created:", signedUrlData?.signedUrl)

    // 7️⃣ Prepare payload for Edge Function
    const payload = {
      recipients,
      fileUrl: signedUrlData.signedUrl,
      reportTitle: report.title,
    }

    console.log("🚀 Invoking send-report Edge Function with payload:", payload)

    const { data: fnData, error: fnError } = await supabaseAdmin.functions.invoke("send-report", {
      body: JSON.stringify(payload),
      headers: {
        "Content-Type": "application/json",
      },
    })

    if (fnError) {
      console.error("❌ Error invoking send-report function:", fnError)
      throw new Error(`Failed to trigger email function: ${fnError.message}`)
    }

    console.log("📨 Edge Function response:", fnData)

    // 8️⃣ Update report as sent
    const { error: updateError } = await supabase
      .from("scheduled_reports")
      .update({ last_sent: new Date().toISOString() })
      .eq("id", reportId)

    if (updateError)
      console.error(`⚠️ Failed to update last_sent for report ${reportId}:`, updateError)

    await logUserAction("send_scheduled_report_now", { report_id: reportId })

    console.log(`✅ Report ${reportId} successfully sent via SendGrid.`)
    return { success: true }
  } catch (error) {
    console.error("❌ Error sending scheduled report:", error)
    return {
      success: false,
      error: error instanceof Error ? error.message : "An unexpected error occurred.",
    }
  } finally {
    // 9️⃣ Cleanup uploaded file
    if (reportFilePath) {
      const { error: removeError } = await supabaseAdmin.storage
        .from("report-attachments")
        .remove([reportFilePath])
      if (removeError) {
        console.error(`⚠️ Failed to clean up file ${reportFilePath}:`, removeError.message)
      }
    }
  }
}
