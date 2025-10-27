"use server"

import { createClient } from "@/lib/supabase/server"
import { logUserAction } from "@/lib/server/audit-log"
import { sectionTitleMap } from "@/lib/utils"
import * as XLSX from "xlsx"
import pptxgen from "pptxgenjs"
import React from "react"
import { renderToStream } from "@react-pdf/renderer"
import { ReportPdf } from "@/components/report-pdf"

// Helper to decode Base64
const fromBase64 = (str: string) => {
  if (typeof Buffer !== "undefined") {
    return Buffer.from(str, "base64")
  } else {
    return Uint8Array.from(atob(str), (c) => c.charCodeAt(0))
  }
}

export async function sendReportByEmail({
  reportTitle,
  fileUrl,
  recipients,
  sections,
}: {
  reportTitle: string
  fileUrl: string
  recipients: string[]
  sections: string[]
}) {
  const supabase = createClient()

  try {
    // ✅ Log report generation
    await logUserAction("generate_report", {
      reportTitle,
      recipients,
      sections,
    })

    // ✅ Prepare payload for Supabase Function
    const payload = {
      reportTitle,
      fileUrl,
      recipients,
    }

    console.log("📦 Sending payload to send-report:", payload)

    // ✅ Call the Edge Function with proper JSON body
    const { data, error } = await supabase.functions.invoke("send-report", {
      body: JSON.stringify(payload), // important!
      headers: {
        "Content-Type": "application/json", // ensure JSON format
      },
    })

    if (error) {
      console.error("❌ Supabase function error:", error)
      throw new Error(error.message)
    }

    console.log("✅ Supabase function response:", data)

    return {
      success: true,
      message: "Report sent successfully via email.",
      data,
    }
  } catch (err: any) {
    console.error("💥 Error in generateCustomReport:", err)
    return {
      success: false,
      message: err.message || "Unexpected error while sending report.",
    }
  }
}
