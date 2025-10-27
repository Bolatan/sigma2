"use server"

import { createClient } from "@/lib/supabase/server"
import { logUserAction } from "@/lib/server/audit-log"
import { sectionTitleMap } from "@/lib/utils"
import * as XLSX from "xlsx"
import pptxgen from "pptxgenjs"

// Helper to decode Base64
const fromBase64 = (str: string) => {
  if (typeof Buffer !== "undefined") {
    return Buffer.from(str, "base64")
  } else {
    return Uint8Array.from(atob(str), (c) => c.charCodeAt(0))
  }
}

export async function generateCustomReport({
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

async function generateReportFile(
  surveyId: string,
  format: "pdf" | "pptx" | "excel",
  sections: string[],
  editableContent: any,
  surveyTitle: string
): Promise<{ fileName: string; fileContent: string; mimeType: string }> {
  // Dummy file generation for now
  const fileName = `${surveyTitle.replace(/ /g, "_")}_report.${format}`;
  const fileContent = "dummy content";
  let mimeType = "";
  if (format === "pdf") {
    mimeType = "application/pdf";
  } else if (format === "pptx") {
    mimeType = "application/vnd.openxmlformats-officedocument.presentationml.presentation";
  } else if (format === "excel") {
    mimeType = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
  }

  return { fileName, fileContent, mimeType };
}

export async function shareReport(
  surveyId: string,
  sections: string[],
  format: "pdf" | "pptx" | "excel",
  editableContent: any,
  recipients: string[],
  surveyTitle: string
) {
  console.log("Sharing report with the following details:");
  console.log({ surveyId, sections, format, editableContent, recipients, surveyTitle });

  const { fileName, fileContent, mimeType } = await generateReportFile(
    surveyId,
    format,
    sections,
    editableContent,
    surveyTitle
  );

  const supabase = createClient();
  const { data, error } = await supabase.storage
    .from("reports")
    .upload(fileName, fromBase64(fileContent), {
      contentType: mimeType,
      upsert: true,
    });

  if (error) {
    console.error("Error uploading report:", error);
    return { success: false, error: "Failed to upload report." };
  }

  const { data: publicUrlData } = supabase.storage
    .from("reports")
    .getPublicUrl(fileName);

  if (!publicUrlData) {
    return { success: false, error: "Failed to get report URL." };
  }

  const result = await generateCustomReport({
    reportTitle: surveyTitle,
    fileUrl: publicUrlData.publicUrl,
    recipients,
    sections,
  });

  if (result.success) {
    return { success: true };
  } else {
    return { success: false, error: result.message };
  }
}
