"use server"

import { createClient, createServiceRoleClient } from "@/lib/supabase/server"
import { logUserAction } from "@/lib/server/audit-log"
import pptxgen from "pptxgenjs"
import * as XLSX from "xlsx"
import { sectionTitleMap } from "@/lib/utils"
const { htmlToText } = require("html-to-text")
import React from "react"
import {
  Document,
  Page,
  Text,
  View,
  StyleSheet,
  renderToStream,
} from "@react-pdf/renderer"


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


// #region --- PDF GENERATION ---

const styles = StyleSheet.create({
  page: {
    fontFamily: "Helvetica",
    fontSize: 10,
    padding: 40,
    backgroundColor: "#ffffff",
  },
  section: {
    marginBottom: 10,
  },
  header: {
    fontSize: 24,
    textAlign: "center",
    marginBottom: 20,
    color: "#1a202c",
  },
  h1: {
    fontSize: 18,
    marginBottom: 10,
    fontWeight: "bold",
    color: "#2d3748",
  },
  h2: {
    fontSize: 14,
    marginBottom: 8,
    fontWeight: "bold",
    color: "#4a5568",
  },
  text: {
    marginBottom: 4,
    color: "#4a5568",
  },
  label: {
    fontWeight: "bold",
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  questionBlock: {
    borderTopColor: "#e2e8f0",
    borderTopWidth: 1,
    paddingTop: 10,
    marginTop: 10,
  },
  answerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 2,
  },
})

const ReportPdfDocument = ({
  reportData,
  sections,
  editableContent,
  reportTitle,
}: {
  reportData: ReportData
  sections: string[]
  editableContent: EditableContent
  reportTitle: string
}) => (
  <Document>
    <Page style={styles.page}>
      <Text style={styles.header}>{reportTitle}</Text>

      {reportData.study_overview && sections.includes("study_overview") && (
        <View style={styles.section}>
          <Text style={styles.h1}>Study Overview</Text>
          <View style={styles.row}>
            <Text>
              <Text style={styles.label}>Project Name: </Text>
              {reportData.study_overview.project_name}
            </Text>
            <Text>
              <Text style={styles.label}>Company: </Text>
              {reportData.study_overview.company_name}
            </Text>
          </View>
          <View style={styles.row}>
            <Text>
              <Text style={styles.label}>Responses: </Text>
              {reportData.study_overview.completed_responses} /{" "}
              {reportData.study_overview.total_responses}
            </Text>
            <Text>
              <Text style={styles.label}>Completion: </Text>
              {reportData.study_overview.completion_rate.toFixed(2)}%
            </Text>
          </View>
          <Text style={styles.text}>
            <Text style={styles.label}>Background: </Text>
            {reportData.study_overview.background}
          </Text>
          <Text style={styles.text}>
            <Text style={styles.label}>Objectives: </Text>
            {reportData.study_overview.objectives}
          </Text>
        </View>
      )}

      {sections.includes("executive_summary") &&
        editableContent.executive_summary && (
          <View style={styles.section}>
            <Text style={styles.h1}>Executive Summary</Text>
            <Text style={styles.text}>
              {htmlToText(editableContent.executive_summary)}
            </Text>
          </View>
        )}

      {reportData.question_analysis &&
        sections.includes("question_analysis") && (
          <View style={styles.section}>
            <Text style={styles.h1}>Question Analysis</Text>
            {reportData.question_analysis.map((q) => (
              <View key={q.id} style={styles.questionBlock}>
                <Text style={styles.h2}>{q.question_text}</Text>
                <Text style={styles.text}>
                  Type: {q.question_type.replace(/_/g, " ")} | Responses:{" "}
                  {q.responses_count}
                </Text>
                {q.answer_data &&
                  q.answer_data.map((a, index) => (
                    <View key={index} style={styles.answerRow}>
                      <Text>{a.answer}</Text>
                      <Text>
                        {a.count} ({a.percentage?.toFixed(1)}%)
                      </Text>
                    </View>
                  ))}
                {q.individual_responses &&
                  q.individual_responses.map((r, index) => (
                    <Text key={index} style={styles.text}>
                      - {r.answer}
                    </Text>
                  ))}
              </View>
            ))}
          </View>
        )}
    </Page>
  </Document>
)

async function createPdf(
  reportData: ReportData,
  sections: string[],
  editableContent: EditableContent,
  reportTitle: string
): Promise<Buffer> {
  const stream = await renderToStream(
    <ReportPdfDocument
      reportData={reportData}
      sections={sections}
      editableContent={editableContent}
      reportTitle={reportTitle}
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
  reportTitle: string
): Promise<Blob> {
  const pptx = new pptxgen()
  pptx.layout = "LAYOUT_16x9"

  // Title Slide
  const titleSlide = pptx.addSlide()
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
    overviewSlide.addText("Study Overview", { x: 0.5, y: 0.25, w: "90%", fontSize: 24, bold: true })
    const overviewTable = [
      [{ text: "Project Name", options: { bold: true } }, overview.project_name],
      [{ text: "Company", options: { bold: true } }, overview.company_name],
      [{ text: "Total Responses", options: { bold: true } }, overview.total_responses.toString()],
      [{ text: "Completion Rate", options: { bold: true } }, `${overview.completion_rate.toFixed(1)}%`],
    ]
    overviewSlide.addTable(overviewTable, { x: 0.5, y: 1.0, w: "90%" })
    overviewSlide.addText(`Background: ${overview.background}`, { x: 0.5, y: 3.5, w: "90%", h: 1 })
    overviewSlide.addText(`Objectives: ${overview.objectives}`, { x: 0.5, y: 4.5, w: "90%", h: 1 })
  }

  // Question Analysis Slides
  if (reportData.question_analysis && sections.includes("question_analysis")) {
    reportData.question_analysis.forEach(q => {
      const slide = pptx.addSlide()
      slide.addText(q.question_text, { x: 0.5, y: 0.25, w: "90%", fontSize: 18, bold: true })

      if (q.answer_data) {
        const chartData = q.answer_data.map(a => ({
          name: a.answer,
          value: a.count ?? 0,
        }))

        slide.addChart(pptx.charts.BAR, chartData, {
          x: 0.5, y: 1.0, w: "90%", h: "80%",
          barDir: 'bar',
          catAxisLabelColor: "495057",
          valAxisLabelColor: "495057",
          showValue: true,
        })
      } else if (q.individual_responses) {
        let responseText = q.individual_responses.map(r => `- ${r.answer}`).join('\n');
        slide.addText(responseText, { x: 0.5, y: 1.0, w: "90%", h: "80%", fontSize: 12 });
      }
    })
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
          reportTitle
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
        fileContent = await createPdf(
          reportDataForPdf,
          sections,
          editableContent,
          reportTitle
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