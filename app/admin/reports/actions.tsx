"use server"

import { createClient, createServiceRoleClient } from "@/lib/supabase/server"
import { logUserAction } from "@/lib/server/audit-log"
import pptxgen from "pptxgenjs"
import * as XLSX from "xlsx"
import { sectionTitleMap } from "@/lib/utils"
import { renderToStream } from '@react-pdf/renderer';
import ReportPdf from './components/pdf/ReportPdf';
import React from 'react';
import { htmlToText } from "html-to-text"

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
  chart_data?: {
    type: 'bar' | 'pie' | 'line'
    labels: string[]
    datasets: {
      label: string
      data: number[]
      backgroundColor?: string[]
      borderColor?: string[]
    }[]
  }
}

interface RawResponseData {
  respondent_id: string
  submitted_at: string
  responses: Record<string, any>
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
  raw_responses?: RawResponseData[]
  executive_summary?: string
  recommendations?: string
  [key: string]: any // For dynamic access
}

interface EditableContent {
  [key: string]: string | undefined
}

// #endregion --- TYPE DEFINITIONS ---

// #region --- DATA FETCHING & RECORDING ---

async function getRawResponses(supabase: any, surveyId: string): Promise<RawResponseData[]> {
  // Step 1: Fetch survey responses along with question responses
  const { data: surveyResponses, error: surveyResponsesError } = await supabase
    .from('survey_responses')
    .select(`
      id,
      user_id,
      completed_at,
      respondent_email,
      question_responses (
        answer_text,
        answer_data,
        question:questions (
          question_text
        )
      )
    `)
    .eq('survey_id', surveyId)
    .not('completed_at', 'is', null)
    .order('completed_at', { ascending: false });

  if (surveyResponsesError) {
    console.error('Error fetching raw responses:', surveyResponsesError);
    return [];
  }

  // Step 2: Extract user IDs and fetch corresponding user emails in a separate query
  const userIds = surveyResponses
    .map((response: any) => response.user_id)
    .filter((id: string | null) => id !== null);

  let userEmailMap = new Map<string, string>();
  if (userIds.length > 0) {
    const { data: users, error: usersError } = await supabase
      .from('profiles')
      .select('id, email')
      .in('id', userIds);

    if (usersError) {
      console.error('Error fetching user profiles:', usersError);
      // Continue without user emails if this fails
    } else {
      userEmailMap = new Map(users.map((user: any) => [user.id, user.email]));
    }
  }

  // Step 3: Map the data, combining results from both queries
  return surveyResponses.map((response: any) => {
    const responses = response.question_responses.reduce((acc: Record<string, any>, qr: any) => {
      if (qr.question && qr.question.question_text) {
        const answer = qr.answer_text || qr.answer_data;
        acc[qr.question.question_text] = answer;
      }
      return acc;
    }, {});

    const respondentId = userEmailMap.get(response.user_id) || response.respondent_email || `Response ID: ${response.id.substring(0, 8)}`;

    return {
      respondent_id: respondentId,
      submitted_at: new Date(response.completed_at).toLocaleString(),
      responses: responses
    };
  });
}

async function enrichQuestionAnalysisWithCharts(
  questionAnalysis: QuestionAnalysisData[]
): Promise<QuestionAnalysisData[]> {
  return questionAnalysis.map(question => {
    // Only generate chart data for quantitative questions
    if (question.answer_data && question.answer_data.length > 0) {
      const chartData = {
        type: 'bar' as const,
        labels: question.answer_data.map(a => a.answer),
        datasets: [{
          label: 'Response Count',
          data: question.answer_data.map(a => a.count || 0),
        }]
      };

      return {
        ...question,
        chart_data: chartData
      };
    }
    
    return question;
  });
}

async function getCustomReportData(supabase: any, surveyId: string, sections: string[]): Promise<ReportData> {
  const dataSections = sections.filter((s) => s !== "executive_summary" && s !== "recommendations" && s !== "raw_responses")
  
  let reportData: ReportData = {};

  if (dataSections.length > 0) {
    const { data, error } = await supabase.rpc("get_custom_report_data", {
      p_survey_id: surveyId,
      p_sections: dataSections,
    })
    if (error) throw new Error(`Failed to fetch custom report data: ${error.message}`)
    reportData = data || {}
  }

  // Fetch raw responses if requested
  if (sections.includes("raw_responses")) {
    reportData.raw_responses = await getRawResponses(supabase, surveyId);
  }

  // Enrich question analysis with chart data
  if (reportData.question_analysis && sections.includes("question_analysis")) {
    reportData.question_analysis = await enrichQuestionAnalysisWithCharts(reportData.question_analysis);
  }

  return reportData;
}


async function createReportRecord(
  surveyId: string,
  reportType: "PDF" | "PPTX" | "Excel"
) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    // This function is called in a fire-and-forget manner, so we just log and exit.
    console.warn("Could not create report record: User not authenticated.");
    return;
  }

  const supabaseAdmin = createServiceRoleClient()
  if (!supabaseAdmin) {
    console.error("Failed to create report record: Service role client is not available.");
    return;
  }

  const format = reportType.toLowerCase().replace("excel", "xlsx") as "pdf" | "xlsx" | "pptx";

  // This record is for an on-demand report, so it should go into the `reports` table.
  // The schema for `reports` is simpler and doesn't include scheduling fields.
  const reportRecord = {
    survey_id: surveyId,
    file_format: format,
    status: 'completed',
    generated_by: user.id,
  };

  const { error } = await supabaseAdmin
    .from("reports") // Corrected table from 'scheduled_reports' to 'reports'
    .insert(reportRecord);

  if (error) {
    console.error("Failed to create on-demand report record:", error);
  } else {
    console.log("Successfully created on-demand report record for survey:", surveyId);
  }
}

// #endregion --- DATA FETCHING & RECORDING ---


// #region --- PDF GENERATION ---

async function createPdf(
  reportData: ReportData,
  sections: string[],
  editableContent: EditableContent,
  reportTitle: string,
  companyLogoUrl?: string,
  agencyLogoUrl?: string
): Promise<Buffer> {
  const stream = await renderToStream(
    <ReportPdf
      reportData={reportData}
      sections={sections}
      editableContent={editableContent}
      reportTitle={reportTitle}
      companyLogoUrl={companyLogoUrl}
      agencyLogoUrl={agencyLogoUrl}
    />
  )

  const chunks: Buffer[] = []
  for await (const chunk of stream) {
    chunks.push(chunk)
  }

  return Buffer.concat(chunks)
}

// #endregion --- PDF GENERATION ---

// #region --- PPTX GENERATION ---

async function createPptx(
  reportData: ReportData,
  sections: string[],
  editableContent: EditableContent,
  reportTitle: string,
  companyLogoUrl?: string,
  agencyLogoUrl?: string
): Promise<Blob> {
  const pptx = new pptxgen()
  pptx.layout = "LAYOUT_16x9"

  // Helper function to add logos to a slide
  const addLogosToSlide = (slide: any) => {
    if (companyLogoUrl) {
      try {
        slide.addImage({
          path: companyLogoUrl,
          x: 0.3,
          y: 0.2,
          w: 1.5,
          h: 0.5,
          sizing: { type: 'contain', w: 1.5, h: 0.5 }
        })
      } catch (error) {
        console.error('Error adding company logo:', error)
      }
    }
    if (agencyLogoUrl) {
      try {
        slide.addImage({
          path: agencyLogoUrl,
          x: 8.5,
          y: 5.1,
          w: 1.2,
          h: 0.4,
          sizing: { type: 'contain', w: 1.2, h: 0.4 }
        })
      } catch (error) {
        console.error('Error adding agency logo:', error)
      }
    }
  }

  // Title Slide
  const titleSlide = pptx.addSlide()
  addLogosToSlide(titleSlide)
  titleSlide.addText(reportTitle, {
    x: 0.5,
    y: 2.5,
    w: "90%",
    align: "center",
    fontSize: 32,
    bold: true,
  })
  titleSlide.addText("Survey Results & Analytics", {
    x: 0.5,
    y: 3.2,
    w: "90%",
    align: "center",
    fontSize: 18,
    color: "666666",
  })

  // Overview Slide
  if (reportData.study_overview && sections.includes("study_overview")) {
    const overview = reportData.study_overview
    const overviewSlide = pptx.addSlide()
    addLogosToSlide(overviewSlide)
    overviewSlide.addText("Study Overview", { x: 0.5, y: 0.8, w: "90%", fontSize: 24, bold: true })
    const overviewTable = [
      [{ text: "Project Name", options: { bold: true } }, overview.project_name],
      [{ text: "Company", options: { bold: true } }, overview.company_name],
      [{ text: "Total Responses", options: { bold: true } }, overview.total_responses.toString()],
      [{ text: "Completion Rate", options: { bold: true } }, `${overview.completion_rate.toFixed(1)}%`],
    ]
    overviewSlide.addTable(overviewTable, { x: 0.5, y: 1.5, w: "90%" })
    overviewSlide.addText(`Background: ${overview.background}`, { x: 0.5, y: 3.5, w: "90%", h: 1, fontSize: 12 })
    overviewSlide.addText(`Objectives: ${overview.objectives}`, { x: 0.5, y: 4.5, w: "90%", h: 1, fontSize: 12 })
  }

  // Question Analysis Slides with Built-in Charts
  if (reportData.question_analysis && sections.includes("question_analysis")) {
    for (const q of reportData.question_analysis) {
      const slide = pptx.addSlide()
      addLogosToSlide(slide)
      slide.addText(q.question_text, { x: 0.5, y: 0.8, w: "90%", fontSize: 18, bold: true })

      if (q.answer_data && q.answer_data.length > 0) {
        // Use pptxgenjs built-in chart (no canvas needed)
        const chartData = [
          {
            name: "Responses", // Series name
            labels: q.answer_data.map(a => a.answer),
            values: q.answer_data.map(a => a.count ?? 0),
          },
        ]

        slide.addChart(pptx.charts.BAR, chartData, {
          x: 1.0,
          y: 1.5,
          w: 8,
          h: 3.5,
          barDir: 'bar',
          catAxisLabelColor: "495057",
          valAxisLabelColor: "495057",
          showValue: true,
          showTitle: false,
          chartColors: ['4472C4', 'ED7D31', 'A5A5A5', 'FFC000', '5B9BD5', '70AD47']
        })
      } else if (q.individual_responses && q.individual_responses.length > 0) {
        let responseText = q.individual_responses.slice(0, 10).map(r => `• ${r.answer}`).join('\n');
        if (q.individual_responses.length > 10) {
          responseText += `\n... and ${q.individual_responses.length - 10} more responses`;
        }
        slide.addText(responseText, { x: 0.5, y: 1.5, w: "90%", fontSize: 11, valign: 'top' });
      }
    }
  }

  // Raw Responses Slides
  if (reportData.raw_responses && sections.includes("raw_responses")) {
    const responsesPerSlide = 2;
    const responses = reportData.raw_responses;
    
    for (let i = 0; i < responses.length; i += responsesPerSlide) {
      const slide = pptx.addSlide();
      addLogosToSlide(slide);
      slide.addText(`Raw Responses (${i + 1}-${Math.min(i + responsesPerSlide, responses.length)} of ${responses.length})`, {
        x: 0.5, y: 0.8, w: "90%", fontSize: 20, bold: true
      });

      const slideResponses = responses.slice(i, i + responsesPerSlide);
      let yPos = 1.5;

      slideResponses.forEach((resp) => {
        const responseText = `Respondent: ${resp.respondent_id}\nSubmitted: ${resp.submitted_at}\n\n${JSON.stringify(resp.responses, null, 2).substring(0, 300)}...`;
        slide.addText(responseText, {
          x: 0.5,
          y: yPos,
          w: "90%",
          h: 2,
          fontSize: 9,
          color: "333333",
          fontFace: "Courier New"
        });
        yPos += 2.2;
      });
    }
  }

  return pptx.write("blob")
}

// #endregion --- PPTX GENERATION ---


// #region --- EXCEL GENERATION ---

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
      q.answers.forEach((a: any) => worksheet_data.push([a.respondent_id || 'N/A', a.answer || 'No Answer']));
    }
  });

  const worksheet = XLSX.utils.aoa_to_sheet(worksheet_data);
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.substring(0, 31));
}

function addExcelContentSheet(workbook: XLSX.WorkBook, sheetName: string, content: string) {
  const worksheet = XLSX.utils.aoa_to_sheet([[content]])
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.substring(0, 31))
}

function addExcelRawResponsesSheet(workbook: XLSX.WorkBook, responses: RawResponseData[]) {
  let worksheet_data: any[] = [
    ["Raw Survey Responses"],
    []
  ];

  responses.forEach((resp, idx) => {
    worksheet_data.push([`Response ${idx + 1}`]);
    worksheet_data.push(["Respondent ID", resp.respondent_id]);
    worksheet_data.push(["Submitted At", resp.submitted_at]);
    worksheet_data.push(["Responses"]);
    
    Object.entries(resp.responses).forEach(([key, value]) => {
      worksheet_data.push([key, JSON.stringify(value)]);
    });
    
    worksheet_data.push([]); // Spacer between responses
  });

  const worksheet = XLSX.utils.aoa_to_sheet(worksheet_data);
  XLSX.utils.book_append_sheet(workbook, worksheet, "Raw Responses");
}

function addExcelQuestionAnalysisSheet(workbook: XLSX.WorkBook, sheetName: string, questions: QuestionAnalysisData[]) {
  let worksheet_data: any[] = [
    ["Question Analysis"]
  ]
  questions.forEach((q) => {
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
        
        // Add note about chart availability
        if (q.chart_data) {
          worksheet_data.push([]);
          worksheet_data.push(["Note: Chart visualization available in PPTX/PDF formats"]);
        }
      }
    }
  })
  const worksheet = XLSX.utils.aoa_to_sheet(worksheet_data)
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.substring(0, 31))
}


async function createExcel(
  reportData: ReportData,
  sections: string[],
  editableContent: EditableContent
): Promise<string> {
  const workbook = XLSX.utils.book_new()

  // 1. Study Overview
  if (reportData.study_overview && sections.includes("study_overview")) {
    const overview = reportData.study_overview
    const overview_ws_data = [
      ["Study Overview"],
      [],
      ["Project Name", overview.project_name],
      ["Company", overview.company_name],
      ["Status", overview.status],
      ["Total Responses", overview.total_responses],
      ["Completed Responses", overview.completed_responses],
      ["Completion Rate", `${overview.completion_rate}%`],
      ["Total Questions", overview.total_questions],
      [],
      ["Background", overview.background],
      ["Objectives", overview.objectives],
      ["Methodology", overview.methodology],
    ]
    const overview_ws = XLSX.utils.aoa_to_sheet(overview_ws_data)
    XLSX.utils.book_append_sheet(workbook, overview_ws, "Study Overview")
  }

  // 2. Executive Summary & Recommendations (from editable content)
  if (sections.includes("executive_summary") && editableContent.executive_summary) {
    addExcelContentSheet(workbook, "Executive Summary", htmlToText(editableContent.executive_summary))
  }
  if (sections.includes("recommendations") && editableContent.recommendations) {
    addExcelContentSheet(workbook, "Recommendations", htmlToText(editableContent.recommendations))
  }

  // 3. Data Sections
  for (const sectionKey in reportData) {
    if (
      sectionKey !== "study_overview" &&
      sectionKey !== "question_analysis" &&
      sectionKey !== "raw_responses" &&
      sections.includes(sectionKey)
    ) {
      const sectionName =
        sectionTitleMap[sectionKey] ||
        sectionKey.replace(/_/g, " ").toUpperCase()
      const questions = reportData[sectionKey] as QuestionData[]
      if (questions && questions.length > 0) {
        addExcelSheet(workbook, sectionName, questions)
      }
    }
  }

  // 4. Detailed Question Analysis
  if (reportData.question_analysis && sections.includes("question_analysis")) {
    addExcelQuestionAnalysisSheet(
      workbook,
      "Question Analysis",
      reportData.question_analysis
    )
  }

  // 5. Raw Responses
  if (reportData.raw_responses && sections.includes("raw_responses")) {
    addExcelRawResponsesSheet(workbook, reportData.raw_responses);
  }

  return XLSX.write(workbook, { bookType: "xlsx", type: "base64" })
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
  companyLogoUrl?: string,
  agencyLogoUrl?: string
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

    let fileContent: string | Buffer
    let fileName: string
    let mimeType: string

    switch (format) {
      case "pptx":
        const reportDataForPptx = await getCustomReportData(
          supabase,
          surveyId,
          sections
        )
        if (
          Object.keys(reportDataForPptx).length === 0 &&
          !editableContent.executive_summary &&
          !editableContent.recommendations
        ) {
          return { error: "No data available to generate a PPTX report." }
        }
        const pptxBlob = await createPptx(
          reportDataForPptx,
          sections,
          editableContent,
          reportTitle,
          companyLogoUrl,
          agencyLogoUrl
        )
        fileContent = Buffer.from(await pptxBlob.arrayBuffer())
        fileName = `${baseFileName}.pptx`
        mimeType =
          "application/vnd.openxmlformats-officedocument.presentationml.presentation"
        break
      case "pdf":
        const reportDataForPdf = await getCustomReportData(supabase, surveyId, sections)
        if (
          Object.keys(reportDataForPdf).length === 0 &&
          !editableContent.executive_summary &&
          !editableContent.recommendations
        ) {
          return { error: "No data available to generate a PDF report." }
        }
        const pdfCompanyLogoUrl = companyLogoUrl?.split("?")[0]
        const pdfAgencyLogoUrl = agencyLogoUrl?.split("?")[0]
        fileContent = await createPdf(
          reportDataForPdf,
          sections,
          editableContent,
          reportTitle,
          pdfCompanyLogoUrl,
          pdfAgencyLogoUrl
        )
        fileName = `${baseFileName}.pdf`
        mimeType = "application/pdf"
        break
      case "excel":
        const reportData = await getCustomReportData(supabase, surveyId, sections)
        if (Object.keys(reportData).length === 0 && !editableContent.executive_summary && !editableContent.recommendations) {
          return { error: "No data available to generate an Excel report." }
        }
        fileContent = await createExcel(reportData, sections, editableContent)
        fileName = `${baseFileName}.xlsx`
        mimeType = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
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
  reportTitle: string,
  companyLogoUrl?: string,
  agencyLogoUrl?: string
): Promise<{ success: boolean; error?: string }> {
  try {
    // 1. Generate the report content
    const report = await generateCustomReport(
      surveyId,
      sections,
      format,
      editableContent,
      companyLogoUrl,
      agencyLogoUrl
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
    const payload = {
      recipients,
      fileName: report.fileName,
      fileUrl: urlData.signedUrl,
      reportTitle,
    };

    console.log("Invoking 'send-report' Edge Function with payload:", JSON.stringify(payload, null, 2));

    const { error: functionError } = await supabase.functions.invoke("send-report", {
      body: JSON.stringify(payload),
    })

    if (functionError) {
      if (functionError.message.includes("Email environment variables are missing")) {
        throw new Error("Report sharing failed: The server is not configured for sending emails. Please contact support and mention 'Resend environment variables'.");
      }
      throw new Error(`Failed to trigger email function: ${functionError.message}`);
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

// #region --- LOGO MANAGEMENT ---

export async function uploadReportLogo(
  surveyId: string,
  logoType: "company" | "agency",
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

    // Validate file type
    const validTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/svg+xml'];
    if (!validTypes.includes(file.type)) {
      throw new Error("Invalid file type. Please upload PNG, JPG, or SVG files only.");
    }

    // Use a generic name to avoid issues with special characters, but keep the extension
    const fileExtension = file.name.split('.').pop();
    const filePath = `report-logos/${surveyId}-${logoType}-logo.${fileExtension}`

    const { error: uploadError } = await supabase.storage
      .from("reports") // Using the existing 'reports' bucket
      .upload(filePath, file, {
        cacheControl: "3600",
        upsert: true, // Overwrite if a logo for this type already exists
      })

    if (uploadError) {
      if (uploadError.message.includes("Bucket not found")) {
        throw new Error("Cannot upload logo: The 'reports' storage bucket has not been configured. Please contact your system administrator.");
      }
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
      logo_type: logoType,
      file_path: filePath,
    })

    return { data: { path: filePath, fullPath: publicUrlData.publicUrl } }
  } catch (error) {
    console.error("Error uploading report logo:", error)
    return { error: error instanceof Error ? error.message : "An unexpected error occurred." }
  }
}

export async function getReportLogos(
  surveyId: string
): Promise<{ data?: { companyLogo?: string; agencyLogo?: string }; error?: string }> {
  try {
    const supabase = createServiceRoleClient()
    if (!supabase) {
      throw new Error("Failed to create Supabase service client.")
    }

    const { data: files, error: listError } = await supabase.storage
      .from("reports")
      .list(`report-logos`, {
        search: surveyId
      })

    if (listError) {
      throw new Error(`Failed to list logos: ${listError.message}`)
    }

    const logos: { companyLogo?: string; agencyLogo?: string } = {}

    if (files && files.length > 0) {
      for (const file of files) {
        const { data: publicUrlData } = supabase.storage
          .from("reports")
          .getPublicUrl(`report-logos/${file.name}`)

        if (publicUrlData) {
          if (file.name.includes('-company-logo')) {
            logos.companyLogo = publicUrlData.publicUrl
          } else if (file.name.includes('-agency-logo')) {
            logos.agencyLogo = publicUrlData.publicUrl
          }
        }
      }
    }

    return { data: logos }
  } catch (error) {
    console.error("Error getting report logos:", error)
    return { error: error instanceof Error ? error.message : "An unexpected error occurred." }
  }
}

export async function deleteReportLogo(
  surveyId: string,
  logoType: "company" | "agency"
): Promise<{ success: boolean; error?: string }> {
  try {
    const supabase = createServiceRoleClient()
    if (!supabase) {
      throw new Error("Failed to create Supabase service client.")
    }

    // List files to find the exact filename with extension
    const { data: files, error: listError } = await supabase.storage
      .from("reports")
      .list(`report-logos`, {
        search: `${surveyId}-${logoType}-logo`
      })

    if (listError) {
      throw new Error(`Failed to list logos: ${listError.message}`)
    }

    if (!files || files.length === 0) {
      return { success: true } // No file to delete
    }

    // Delete the found file
    const filePath = `report-logos/${files[0].name}`
    const { error: deleteError } = await supabase.storage
      .from("reports")
      .remove([filePath])

    if (deleteError) {
      throw new Error(`Failed to delete logo: ${deleteError.message}`)
    }

    await logUserAction("delete_report_logo", {
      survey_id: surveyId,
      logo_type: logoType,
      file_path: filePath,
    })

    return { success: true }
  } catch (error) {
    console.error("Error deleting report logo:", error)
    return {
      success: false,
      error: error instanceof Error ? error.message : "An unexpected error occurred."
    }
  }
}

// #endregion --- LOGO MANAGEMENT ---
