"use server"

import { createClient, createServiceRoleClient } from "@/lib/supabase/server"
import { logUserAction } from "@/lib/server/audit-log"
import { generateCustomReport } from "@/app/admin/reports/actions"
import { reportTypeToSectionsMap } from "@/lib/utils"

// Helper to safely decode Base64 → Uint8Array
const fromBase64 = (str: string): Uint8Array => {
  if (typeof Buffer !== "undefined") {
    return Buffer.from(str, "base64")
  }
  const binary = atob(str)
  const len = binary.length
  const bytes = new Uint8Array(len)
  for (let i = 0; i < len; i++) bytes[i] = binary.charCodeAt(i)
  return bytes
}

/**
 * Sends a scheduled report immediately.
 * Invokes the Edge Function "send-report" with recipients, fileUrl, and title.
 */
export async function sendScheduledReportNow(
  reportId: string,
): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient()
  const supabaseAdmin = createServiceRoleClient()

  if (!supabaseAdmin) {
    console.error("Service role client unavailable.")
    return { success: false, error: "Server configuration error." }
  }

  let uploadedFilePath: string | null = null

  try {
    // 1️⃣ Fetch report details
    const { data: report, error: fetchError } = await supabase
      .from("scheduled_reports")
      .select("*")
      .eq("id", reportId)
      .single()

    if (fetchError) throw new Error(`Failed to fetch scheduled report: ${fetchError.message}`)
    if (!report) throw new Error(`Report with ID ${reportId} not found.`)

    // 2️⃣ Validate recipients
    let recipients = report.recipients
    if (typeof recipients === "string") {
      try {
        recipients = JSON.parse(recipients)
      } catch {
        throw new Error("Invalid recipients format. Expected JSON array.")
      }
    }
    if (!Array.isArray(recipients) || recipients.length === 0)
      throw new Error("Recipients array is missing or empty.")

    console.log("📧 Valid recipients:", recipients)

    // 3️⃣ Validate report type and sections
    const sections = reportTypeToSectionsMap[report.report_type]
    if (!sections) throw new Error(`Invalid report type: ${report.report_type}`)

    const format = report.format
    if (!["pdf", "excel", "pptx"].includes(format))
      throw new Error(`Unsupported report format: ${format}`)

    if (!report.survey_ids || report.survey_ids.length === 0)
      throw new Error("No surveys attached to this report.")

    const surveyId = report.survey_ids[0]

    // 4️⃣ Generate the file using reports/actions.ts
    const editableContent = { executive_summary: "", recommendations: "" }
    const reportResult = await generateCustomReport(surveyId, sections, format, editableContent)

    if (reportResult.error) throw new Error(reportResult.error)
    if (!reportResult.fileContent || !reportResult.fileName)
      throw new Error("Report generation returned no file content.")

    // 5️⃣ Upload file to Supabase storage
    const bytes = fromBase64(reportResult.fileContent)
    uploadedFilePath = `scheduled-reports/${reportId}-${Date.now()}-${reportResult.fileName}`

    const { error: uploadError } = await supabaseAdmin.storage
      .from("report-attachments")
      .upload(uploadedFilePath, bytes, {
        contentType: reportResult.mimeType,
        upsert: true,
      })

    if (uploadError) throw new Error(`Failed to upload report: ${uploadError.message}`)

    // 6️⃣ Generate a signed URL for 5 minutes
    const { data: signedData, error: signedUrlError } = await supabaseAdmin.storage
      .from("report-attachments")
      .createSignedUrl(uploadedFilePath, 300)

    if (signedUrlError) throw new Error(`Failed to create signed URL: ${signedUrlError.message}`)

    // 7️⃣ Prepare JSON payload for the Edge Function
    const payload = {
      recipients,
      fileUrl: signedData.signedUrl,
      reportTitle: report.title || "Automated Report",
    }

    console.log("📨 Invoking send-report function with payload:", payload)

    // 8️⃣ Call the Edge Function
    const { data: fnResponse, error: fnError } = await supabaseAdmin.functions.invoke(
      "send-report",
      {
        body: JSON.stringify(payload),
        headers: { "Content-Type": "application/json" },
      },
    )

    if (fnError) throw new Error(`Edge Function failed: ${fnError.message}`)
    console.log("✅ send-report function response:", fnResponse)

    // 9️⃣ Update last_sent timestamp
    const { error: updateError } = await supabase
      .from("scheduled_reports")
      .update({ last_sent: new Date().toISOString() })
      .eq("id", reportId)

    if (updateError) console.error("Failed to update last_sent:", updateError.message)

    // 🔟 Log audit event
    await logUserAction("send_scheduled_report_now", { report_id: reportId })

    console.log(`✅ Report ${reportId} successfully sent.`)
    return { success: true }
  } catch (err) {
    console.error("❌ Error sending report:", err)
    return {
      success: false,
      error: err instanceof Error ? err.message : "Unknown error",
    }
  } finally {
    // Clean up uploaded file after sending
    if (uploadedFilePath) {
      const { error: removeError } = await supabaseAdmin.storage
        .from("report-attachments")
        .remove([uploadedFilePath])
      if (removeError)
        console.error(`Failed to clean up file ${uploadedFilePath}:`, removeError.message)
    }
  }
}
