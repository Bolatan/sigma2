"use server"

import { createClient, createServiceRoleClient } from "@/lib/supabase/server"
import { logUserAction } from "@/lib/server/audit-log"
import pptxgen from "pptxgenjs"
import * as XLSX from "xlsx"
import { sectionTitleMap } from "@/lib/utils"
import { cookies } from "next/headers"
const { htmlToText } = require("html-to-text")
import { renderToStream } from '@react-pdf/renderer';
import ReportPdf from './components/pdf/ReportPdf';
import React from 'react';


// #region --- TYPE DEFINITIONS ---

interface Answer {
  answer: string
  count: number
  percentage: number
}

interface QuestionData {
  question: string
  answers: Answer[]
}

// Specific type for the new detailed question analysis section
interface QuestionAnalysisData {
  id: string
  question_text: string
  question_type: string
  order_index: number
  responses_count: number
  answer_data: {
    answer: string
    count?: number
    percentage?: number
  }[] | null
  individual_responses: {
    answer: string
  }[] | null
}


interface RespondentProfileData {
  question: string
  answers: Answer[]
}

interface StudyOverviewData {
  project_name: string
  background: string
  objectives: string
  methodology: string
  total_responses: number
  company_name: string
  total_questions: number
  completed_responses: number
  completion_rate: number
  status: string
}

interface ReportData {
  study_overview?: StudyOverviewData
  respondent_profile?: RespondentProfileData[]
  brand_awareness_perception?: QuestionData[]
  brand_usage_purchase_behavior?: QuestionData[]
  customer_satisfaction_loyalty?: QuestionData[]
  challenges_improvement_opportunities?: QuestionData[]
  outlet_dynamics?: QuestionData[]
  product_stocking_restocking?: QuestionData[]
  supply_methods_barriers?: QuestionData[]
  trade_margins_pricing?: QuestionData[]
  trade_customer_lifecycle_support?: QuestionData[]
  drivers_of_purchase?: QuestionData[]
  marketing_channels_awareness?: QuestionData[]
  question_analysis?: QuestionAnalysisData[]
  executive_summary?: string
  recommendations?: string
  [key: string]: any // For dynamic access
}

interface EditableContent {
  [key: string]: string | undefined
}

// #endregion --- TYPE DEFINITIONS ---

// #region --- DATA FETCHING & RECORDING ---

async function getCustomReportData(supabase: any, surveyId: string, sections: string[]): Promise<ReportData> {
  const dataSections = sections.filter((s) => s !== "executive_summary" && s !== "recommendations")
  if (dataSections.length === 0) return {}

  const { data, error } = await supabase.rpc("get_custom_report_data", {
    p_survey_id: surveyId,
    p_sections: dataSections,
  })
  if (error) throw new Error(`Failed to fetch custom report data: ${error.message}`)
  return data
}


async function createReportRecord(
  surveyId: string,
  reportType: "PDF" | "PPTX" | "Excel"
) {
  // Use the standard client to get the user from the session
  const supabase = createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    console.warn(
      "Could not create report record: User not authenticated. This might happen during automated processes."
    )
    return // Exit gracefully
  }

  // Use the service role client for inserting the record
  const supabaseAdmin = createServiceRoleClient()
  if (!supabaseAdmin) {
    console.error(
      "Failed to create report record: Service role client is not available."
    )
    return
  }

  const format = reportType
    .toLowerCase()
    .replace("excel", "xlsx") as "pdf" | "xlsx" | "pptx"

  const reportRecord = {
    title: `On-Demand ${reportType} Report`,
    report_type: "detailed",
    format: format,
    schedule: "once",
    recipients: [user.email],
    is_active: true,
    survey_ids: [surveyId],
    created_by: user.id,
  }

  const { error } = await supabaseAdmin
    .from("scheduled_reports")
    .insert(reportRecord)

  if (error) {
    console.error("Failed to create report record:", error)
  }
}

// #endregion --- DATA FETCHING & RECORDING ---


// #region --- REPORT GENERATION ---

async function createPdfFromData(data: ReportData): Promise<Buffer> {
  const stream = await renderToStream(<ReportPdf data={data} />);
  const chunks: Buffer[] = [];
  return new Promise((resolve, reject) => {
    stream.on('data', (chunk) => chunks.push(chunk));
    stream.on('end', () => resolve(Buffer.concat(chunks)));
    stream.on('error', (err) => reject(err));
  });
}

async function createPptxFromData(data: ReportData, surveyTitle: string): Promise<Blob> {
    const pptx = new pptxgen();
    pptx.layout = "LAYOUT_16x9";

    // --- Title Slide ---
    const titleSlide = pptx.addSlide();
    titleSlide.addText(surveyTitle, { x: 0.5, y: 2.5, w: '90%', align: 'center', fontSize: 32, bold: true });
    titleSlide.addText("Survey Results & Analytics", { x: 0.5, y: 3.2, w: '90%', align: 'center', fontSize: 18, color: '666666' });

    // --- Study Overview Slide ---
    if (data.study_overview) {
        const overviewSlide = pptx.addSlide();
        overviewSlide.addText("Study Overview", { x: 0.5, y: 0.2, w: '90%', fontSize: 24, bold: true });
        let overviewText = `Company: ${data.study_overview.company_name}\n`;
        overviewText += `Background: ${data.study_overview.background}\n`;
        overviewText += `Objectives: ${data.study_overview.objectives}\n`;
        overviewText += `Methodology: ${data.study_overview.methodology}\n`;
        overviewText += `Total Responses: ${data.study_overview.total_responses}`;
        overviewSlide.addText(overviewText, { x: 0.5, y: 1.0, w: '90%', h: '80%', fontSize: 12 });
    }

    // --- Question Analysis Slides ---
    if (data.question_analysis) {
        for (const q of data.question_analysis) {
            const slide = pptx.addSlide();
            slide.addText(`Q${q.order_index + 1}: ${q.question_text}`, { x: 0.5, y: 0.2, w: '90%', fontSize: 18, bold: true });

            if (q.answer_data) {
                const rows = [['Answer', 'Count', 'Percentage']];
                q.answer_data.forEach(a => {
                    rows.push([a.answer, a.count?.toString() || 'N/A', `${a.percentage?.toFixed(1) || 'N/A'}%`]);
                });
                slide.addTable(rows, { x: 0.5, y: 1.0, w: '90%', autoPage: true });
            } else if (q.individual_responses) {
                 const responses = q.individual_responses.map(r => r.answer).join('\n');
                 slide.addText(responses, { x: 0.5, y: 1.0, w: '90%', h: '80%', fontSize: 10 });
            }
        }
    }

    return pptx.write('blob');
}

// #endregion --- REPORT GENERATION ---


// #region --- EXCEL GENERATION (Largely Unchanged) ---

function addExcelSheet(workbook: XLSX.WorkBook, sheetName: string, questions: QuestionData[]) {
  let worksheet_data: any[] = [];
  questions.forEach((q, i) => {
    if (i > 0) worksheet_data.push([]); // Add space between questions
    worksheet_data.push([q.question]);

    if (q.answers.length === 0) {
      worksheet_data.push(["No responses"]);
      return;
    }

    const isQuantitative = q.answers[0] && typeof q.answers[0].count !== 'undefined';

    if (isQuantitative) {
      worksheet_data.push(["Answer", "Count", "Percentage"]);
      q.answers.forEach((a) => worksheet_data.push([a.answer, a.count, a.percentage]));
    } else {
      worksheet_data.push(["Respondent ID", "Response"]);
      q.answers.forEach((a: any) => worksheet_data.push([(a.respondent_id || 'N/A').substring(0, 8), a.answer || 'No Answer']));
    }
  });

  const worksheet = XLSX.utils.aoa_to_sheet(worksheet_data);
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.substring(0, 31));
}

function addExcelContentSheet(workbook: XLSX.WorkBook, sheetName: string, content: string) {
  const worksheet = XLSX.utils.aoa_to_sheet([[content]])
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.substring(0, 31))
}

function addExcelQuestionAnalysisSheet(workbook: XLSX.WorkBook, sheetName: string, questions: QuestionAnalysisData[]) {
  let worksheet_data: any[] = [
    ["Question Analysis"]
  ]
  questions.forEach((q, i) => {
    worksheet_data.push([]) // Spacer
    worksheet_data.push([`Q${q.order_index + 1}: ${q.question_text}`])
    worksheet_data.push([`Type: ${q.question_type.replace(/_/g, " ")}`, `Responses: ${q.responses_count}`])
    worksheet_data.push([]) // Spacer for table

    const isQualitative = [
        "text_short",
        "text_long",
        "email",
        "picture_upload",
        "video_upload",
        "audio_recording",
      ].includes(q.question_type)

    if (q.responses_count === 0) {
      worksheet_data.push(["No responses for this question."])
      return
    }

    if (isQualitative) {
      if (q.individual_responses && q.individual_responses.length > 0) {
        worksheet_data.push(["Response"])
        q.individual_responses.forEach((res) => worksheet_data.push([res.answer || "No response"]))
      }
    } else {
      if (q.answer_data && q.answer_data.length > 0) {
        worksheet_data.push(["Response Breakdown"])
        worksheet_data.push(["Answer", "Count", "Percentage"])
        q.answer_data.forEach((a) => worksheet_data.push([a.answer, a.count, `${a.percentage}%`]))
      }
    }
  })
  const worksheet = XLSX.utils.aoa_to_sheet(worksheet_data)
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.substring(0, 31))
}


async function createExcelFromData(reportData: ReportData, sections: string[]): Promise<string> {
  const workbook = XLSX.utils.book_new();

  // Add Study Overview
  if (reportData.study_overview) {
    const overview_ws_data = [
      ["Study Overview"],
      [],
      ["Project Name", reportData.study_overview.project_name],
      ["Company Name", reportData.study_overview.company_name],
      ["Background", reportData.study_overview.background],
      ["Objectives", reportData.study_overview.objectives],
      ["Methodology", reportData.study_overview.methodology],
      ["Status", reportData.study_overview.status],
      [],
      ["Responses"],
      ["Total Responses", reportData.study_overview.total_responses],
      ["Completed Responses", reportData.study_overview.completed_responses],
      ["Completion Rate", `${reportData.study_overview.completion_rate}%`],
      ["Total Questions", reportData.study_overview.total_questions],
    ];
    const overview_ws = XLSX.utils.aoa_to_sheet(overview_ws_data);
    XLSX.utils.book_append_sheet(workbook, overview_ws, "Study Overview");
  }

  // Add other sections dynamically
  for (const section of sections) {
    const sectionData = reportData[section];
    const sectionTitle = sectionTitleMap[section] || "Unnamed Section";

    if (!sectionData) continue;

    // Handle different types of sections
    if (section === 'executive_summary' || section === 'recommendations') {
      if (typeof sectionData === 'string') {
        addExcelContentSheet(workbook, sectionTitle, sectionData);
      }
    } else if (section === 'question_analysis' && Array.isArray(sectionData)) {
        addExcelQuestionAnalysisSheet(workbook, sectionTitle, sectionData as QuestionAnalysisData[]);
    } else if (Array.isArray(sectionData)) {
      addExcelSheet(workbook, sectionTitle, sectionData as QuestionData[]);
    }
  }

  return XLSX.write(workbook, { bookType: "xlsx", type: "base64" });
}

// #endregion --- EXCEL GENERATION ---

// #region --- MAIN EXPORTED ACTION ---
export async function getReportDataForEditing(
  surveyId: string,
  sections: string[],
): Promise<{ data?: ReportData; error?: string }> {
  try {
    const supabase = createServiceRoleClient()
    if (!supabase) {
      throw new Error("Failed to create Supabase service client. Check environment variables.");
    }
    const reportData = await getCustomReportData(supabase, surveyId, sections);
    return { data: reportData };
  } catch (error) {
    console.error("Error fetching report data for editing:", error);
    return { error: error instanceof Error ? error.message : "An unexpected error occurred." };
  }
}
export async function generateCustomReport(
  surveyId: string,
  sections: string[],
  format: "pptx" | "pdf" | "excel",
  editableContent: EditableContent,
): Promise<{
  fileContent?: string
  fileName?: string
  error?: string
  mimeType?: string
}> {
  try {
    const supabase = createServiceRoleClient()
    if (!supabase) {
      throw new Error("Failed to create Supabase service client. Check environment variables.");
    }

    const { data: survey, error: surveyError } = await supabase
        .from('surveys')
        .select('title')
        .eq('id', surveyId)
        .single();

    if (surveyError) {
        throw new Error(`Failed to fetch survey title: ${surveyError.message}`);
    }

    const reportTitle = survey.title;
    const baseFileName = `${reportTitle.replace(/ /g, "_")}_Report`;

    // The URL for our new page-based report
    const reportUrl = `${process.env.NEXT_PUBLIC_APP_URL}/report/${surveyId}`;

    let fileContent: string | Buffer
    let fileName: string
    let mimeType: string

    switch (format) {
      case "pptx":
        const pptxReportData = await getCustomReportData(supabase, surveyId, sections);
        if (editableContent.executive_summary) {
            pptxReportData.executive_summary = editableContent.executive_summary;
        }
        if (editableContent.recommendations) {
            pptxReportData.recommendations = editableContent.recommendations;
        }
        const pptxBlob = await createPptxFromData(pptxReportData, reportTitle);
        fileContent = Buffer.from(await pptxBlob.arrayBuffer());
        fileName = `${baseFileName}.pptx`
        mimeType = "application/vnd.openxmlformats-officedocument.presentationml.presentation"
        break
      case "pdf":
        const pdfReportData = await getCustomReportData(supabase, surveyId, sections);
         if (editableContent.executive_summary) {
            pdfReportData.executive_summary = editableContent.executive_summary;
        }
        if (editableContent.recommendations) {
            pdfReportData.recommendations = editableContent.recommendations;
        }
        fileContent = await createPdfFromData(pdfReportData);
        fileName = `${baseFileName}.pdf`
        mimeType = "application/pdf"
        break
      case "excel":
        // Excel generation still uses the old data-driven method
        const reportData = await getCustomReportData(supabase, surveyId, sections);
        if (Object.keys(reportData).length === 0) {
            return { error: "No response data available for this Excel report." };
        }
        fileContent = await createExcelFromData(reportData, sections)
        fileName = `${baseFileName}.xlsx`
        mimeType =
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        break
      default:
        return { error: "Unsupported report format." }
    }

    // Asynchronously log the report generation without blocking the response
    createReportRecord(
      surveyId,
      format.toUpperCase() as "PPTX" | "PDF" | "EXCEL"
    ).catch(console.error)

    await logUserAction("generate_custom_report", {
      survey_id: surveyId,
      format,
      sections,
    })

    if (fileContent instanceof Buffer) {
      return {
        fileContent: fileContent.toString("base64"),
        fileName,
        mimeType,
      }
    }

    return {
      fileContent: fileContent, // This is for Excel (base64 string)
      fileName,
      mimeType,
    }
  } catch (error) {
    console.error("Error generating custom report:", error)
    return { error: error instanceof Error ? error.message : "An unexpected error occurred." }
  }
}

export async function shareReport(
  surveyId: string,
  sections: string[],
  format: "pptx" | "pdf" | "excel",
  editableContent: EditableContent,
  recipients: string[],
  reportTitle: string
): Promise<{ success: boolean; error?: string }> {
  try {
    // 1. Generate the report content
    const report = await generateCustomReport(
      surveyId,
      sections,
      format,
      editableContent
    );

    if (report.error || !report.fileContent || !report.fileName || !report.mimeType) {
      throw new Error(report.error || "Failed to generate report for an unknown reason.");
    }

    const supabase = createServiceRoleClient();
    if (!supabase) {
      throw new Error("Failed to create Supabase service client for sharing. Check environment variables.");
    }

    // 2. Decode the base64 content and upload to storage
    const filePath = `shared-reports/${new Date().toISOString()}-${report.fileName}`;
    const fileBuffer = Buffer.from(report.fileContent, 'base64');
    const { error: uploadError } = await supabase.storage
      .from("reports") // Assumes a bucket named "reports" exists
      .upload(filePath, fileBuffer, { contentType: report.mimeType });

    if (uploadError) {
      throw new Error(`Failed to upload report to storage: ${uploadError.message}`);
    }

    // 3. Create a signed URL for the uploaded file
    const { data: urlData, error: urlError } = await supabase.storage
      .from("reports")
      .createSignedUrl(filePath, 60 * 60 * 24); // 24-hour expiry

    if (urlError) {
      throw new Error(`Failed to create signed URL: ${urlError.message}`);
    }

    // 4. Invoke the Edge Function with the file URL
    const { error: functionError } = await supabase.functions.invoke("send-report", {
      body: {
        recipients,
        fileName: report.fileName,
        fileUrl: urlData.signedUrl,
        reportTitle,
      },
    })

    if (functionError) {
      throw new Error(`Failed to send report: ${functionError.message}`);
    }

    await logUserAction("share_report", {
      survey_id: surveyId,
      format,
      recipients,
    });

    return { success: true };
  } catch (error) {
    console.error("Error sharing report:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "An unexpected error occurred.",
    };
  }
}
// #endregion --- MAIN EXPORTED ACTION ---

// #region --- LOGO UPLOAD ---

export async function uploadReportLogo(
  surveyId: string,
  position: "left" | "right",
  formData: FormData
): Promise<{ data?: { path: string; fullPath: string }; error?: string }> {
  try {
    const supabase = createServiceRoleClient()
    if (!supabase) {
      throw new Error("Failed to create Supabase service client.")
    }

    const file = formData.get("file") as File
    if (!file) {
      throw new Error("No file provided.")
    }

    // Use a generic name to avoid issues with special characters, but keep the extension
    const fileExtension = file.name.split('.').pop();
    const filePath = `report-logos/${surveyId}-${position}-logo.${fileExtension}`

    const { error: uploadError } = await supabase.storage
      .from("reports") // Using the existing 'reports' bucket
      .upload(filePath, file, {
        cacheControl: "3600",
        upsert: true, // Overwrite if a logo for this position already exists
      })

    if (uploadError) {
      throw new Error(`Storage error: ${uploadError.message}`)
    }

    const { data: publicUrlData } = supabase.storage
      .from("reports")
      .getPublicUrl(filePath)

    if (!publicUrlData) {
        throw new Error("Could not get public URL for the uploaded file.")
    }

    await logUserAction("upload_report_logo", {
      survey_id: surveyId,
      position,
      file_path: filePath,
    })

    return { data: { path: filePath, fullPath: publicUrlData.publicUrl } }
  } catch (error) {
    console.error("Error uploading report logo:", error)
    return { error: error instanceof Error ? error.message : "An unexpected error occurred." }
  }
}

// #endregion --- LOGO UPLOAD ---