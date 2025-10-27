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

export async function generateCustomReport(
  surveyId: string,
  sections: string[],
  format: "pdf" | "pptx" | "excel",
  editableContent: any
) {
  const supabase = createClient();
  const { data: survey, error } = await supabase
    .from("surveys")
    .select("title")
    .eq("id", surveyId)
    .single();

  if (error || !survey) {
    return { error: "Survey not found." };
  }

  const { fileName, fileContent, mimeType } = await generateReportFile(
    surveyId,
    format,
    sections,
    editableContent,
    survey.title
  );

  return { fileName, fileContent, mimeType };
}

async function generateReportFile(
  surveyId: string,
  format: "pdf" | "pptx" | "excel",
  sections: string[],
  editableContent: any,
  surveyTitle: string
): Promise<{ fileName: string; fileContent: string; mimeType: string }> {
  const supabase = createClient();
  const { data: survey, error } = await supabase
    .from("surveys")
    .select(
      `
      *,
      questions (
        *,
        question_responses (*)
      )
    `
    )
    .eq("id", surveyId)
    .single();

  if (error || !survey) {
    throw new Error("Survey not found.");
  }

  const fileName = `${surveyTitle.replace(/ /g, "_")}_report.${format}`;
  let fileContent = "";
  let mimeType = "";

  if (format === "pdf") {
    mimeType = "application/pdf";
    const stream = await renderToStream(<ReportPdf survey={survey} />);
    const chunks = [];
    for await (const chunk of stream) {
      chunks.push(chunk);
    }
    fileContent = Buffer.concat(chunks).toString("base64");
  } else if (format === "pptx") {
    mimeType = "application/vnd.openxmlformats-officedocument.presentationml.presentation";
    const pptx = new pptxgen();
    pptx.addSection({ title: "Survey Results" });
    survey.questions.forEach(question => {
      const slide = pptx.addSlide({ sectionTitle: "Survey Results" });
      slide.addText(question.question_text, { x: 0.5, y: 0.7, fontSize: 18 });
      question.question_responses.forEach((response, index) => {
        slide.addText(`${index + 1}. ${response.answer_text || "No response"}`, { x: 0.5, y: 1.5 + (index * 0.5), fontSize: 12 });
      });
    });
    fileContent = await pptx.write("base64") as string;
  } else if (format === "excel") {
    mimeType = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(
      survey.questions.flatMap(q =>
        q.question_responses.map(r => ({
          question: q.question_text,
          answer: r.answer_text,
        }))
      )
    );
    XLSX.utils.book_append_sheet(wb, ws, "Survey Responses");
    const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
    fileContent = Buffer.from(buf).toString("base64");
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

  const result = await sendReportByEmail({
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
