"use server"

import { createClient, createServiceRoleClient } from "@/lib/supabase/server"
import { logUserAction } from "@/lib/server/audit-log"
import { createPdf } from "@/lib/pdf-generator"
import { sectionTitleMap } from "@/lib/utils"
import pptxgen from "pptxgenjs"
import * as XLSX from "xlsx"

// =====================================================
// 📨 SEND REPORT EMAIL (via Supabase Edge Function)
// =====================================================

type SendReportPayload = {
  recipients: string[]
  fileUrl: string
  reportTitle: string
}

export async function sendReportEmail(payload: SendReportPayload) {
  console.log("📤 Preparing to send report via Supabase Edge Function...")

  const supabase = createClient()

  try {
    const { recipients, fileUrl, reportTitle } = payload

    if (!recipients?.length || !fileUrl || !reportTitle) {
      throw new Error("Missing one or more required fields: recipients, fileUrl, reportTitle.")
    }

    await logUserAction("send_report_email", { reportTitle, recipients })

    const { data, error } = await supabase.functions.invoke("send-report", {
      body: JSON.stringify({ recipients, fileUrl, reportTitle }), // ensure proper JSON
      headers: { "Content-Type": "application/json" },
    })

    if (error) {
      console.error("❌ Failed to trigger email function:", error)
      throw new Error(`Failed to trigger email function: ${error.message || error}`)
    }

    console.log("✅ Report email successfully sent:", data)
    return { success: true, message: data?.message || "Report sent successfully." }
  } catch (err: any) {
    console.error("💥 Failed to send report:", err.message)
    return { success: false, message: `Failed to send report: ${err.message}` }
  }
}

// =====================================================
// 📄 GENERATE CUSTOM REPORT (PDF / XLSX / PPTX)
// =====================================================

function safeReplace(value: any, pattern: string | RegExp, replacement: string) {
  return typeof value === "string" ? value.replace(pattern, replacement) : ""
}

export async function generateCustomReport(
  reportData: any,
  format: string,
  reportTitle: string
) {
  console.log("🧾 Generating custom report:", reportTitle)

  try {
    // Validate inputs
    if (!reportData || typeof reportData !== "object") {
      throw new Error("Invalid or missing report data.")
    }

    if (!format || typeof format !== "string") {
      throw new Error("Invalid or missing report format.")
    }

    if (typeof reportTitle !== "string" || !reportTitle.trim()) {
      throw new Error("Invalid or missing report title.")
    }

    // Clean report title to avoid .replace errors downstream
    const cleanTitle = safeReplace(reportTitle, /[^a-zA-Z0-9\s\-_.]/g, "").trim() || "Untitled Report"

    // ===== PDF GENERATION =====
    if (format === "pdf") {
      const pdfResult = await createPdf(reportData, cleanTitle)
      if (!pdfResult) throw new Error("PDF generation returned empty content.")
      return pdfResult
    }

    // ===== EXCEL GENERATION =====
    if (format === "xlsx") {
      const worksheet = XLSX.utils.json_to_sheet(
        Array.isArray(reportData) ? reportData : [reportData]
      )
      const workbook = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(workbook, worksheet, "Report")
      const buffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" })
      return buffer
    }

    // ===== PPTX GENERATION =====
    if (format === "pptx") {
      const pptx = new pptxgen()
      const slide = pptx.addSlide()
      slide.addText(cleanTitle, { x: 1, y: 0.5, fontSize: 24, bold: true })
      slide.addText("Report generated successfully.", { x: 1, y: 1.5, fontSize: 14 })

      // Defensive check for missing report data
      if (reportData && typeof reportData === "object") {
        slide.addText(`Sections: ${Object.keys(reportData).length}`, {
          x: 1,
          y: 2.2,
          fontSize: 12,
        })
      }

      const arrayBuffer = await pptx.write("arraybuffer")
      return arrayBuffer
    }

    throw new Error(`Unsupported report format: ${format}`)
  } catch (error: any) {
    console.error("❌ Error generating report:", error.message, error.stack)
    throw new Error(`Failed to generate report: ${error.message}`)
  }
}

// =====================================================
// 🖼️ UPLOAD REPORT LOGO (Company or Agency)
// =====================================================

export async function uploadReportLogo(
  surveyId: string,
  logoType: "company" | "agency",
  file: File
): Promise<{ success: boolean; fileUrl?: string; error?: string }> {
  try {
    const supabase = createServiceRoleClient()
    const fileExt = file.name.split(".").pop()
    const fileName = `${surveyId}-${logoType}-logo.${fileExt}`
    const filePath = `report-logos/${fileName}`

    const { error: uploadError } = await supabase.storage
      .from("reports")
      .upload(filePath, file, { upsert: true })

    if (uploadError) {
      throw new Error(`Upload failed: ${uploadError.message}`)
    }

    const { data } = supabase.storage.from("reports").getPublicUrl(filePath)
    const fileUrl = data.publicUrl

    await logUserAction("upload_report_logo", {
      survey_id: surveyId,
      logo_type: logoType,
      file_path: filePath,
    })

    return { success: true, fileUrl }
  } catch (error: any) {
    console.error("❌ Error uploading logo:", error)
    return { success: false, error: error.message }
  }
}

// =====================================================
// 🗑️ DELETE REPORT LOGO
// =====================================================

export async function deleteReportLogo(
  surveyId: string,
  logoType: "company" | "agency"
): Promise<{ success: boolean; error?: string }> {
  try {
    const supabase = createServiceRoleClient()
    if (!supabase) {
      throw new Error("Failed to create Supabase service client.")
    }

    const { data: files, error: listError } = await supabase.storage
      .from("reports")
      .list("report-logos", { search: `${surveyId}-${logoType}-logo` })

    if (listError) {
      throw new Error(`Failed to list logos for deletion: ${listError.message}`)
    }

    if (!files || files.length === 0) {
      return { success: false, error: "No logo found to delete." }
    }

    const filePaths = files.map((file) => `report-logos/${file.name}`)
    const { error: deleteError } = await supabase.storage
      .from("reports")
      .remove(filePaths)

    if (deleteError) {
      throw new Error(`Failed to delete logo: ${deleteError.message}`)
    }

    await logUserAction("delete_report_logo", {
      survey_id: surveyId,
      logo_type: logoType,
    })

    return { success: true }
  } catch (error: any) {
    console.error("❌ Error deleting report logo:", error)
    return {
      success: false,
      error: error.message || "An unexpected error occurred.",
    }
  }
}
