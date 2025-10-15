"use server"

import { createClient, createServiceRoleClient } from "@/lib/supabase/server"
import jsPDF from "jspdf"
require("jspdf-autotable")
import pptxgen from "pptxgenjs"
import * as XLSX from "xlsx"
import { sectionTitleMap } from "@/lib/utils"
const { htmlToText } = require("html-to-text")

// #region --- TYPE DEFINITIONS ---

declare module "jspdf" {
  interface jsPDF {
    autoTable: (options: any) => jsPDF
  }
}

interface Answer {
  answer: string
  count: number
  percentage: number
}

interface QuestionData {
  question: string
  answers: Answer[]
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
}

interface RawResponseData {
  question: string;
  answer: string | string[];
  respondent_id: string;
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
  executive_summary?: string
  recommendations?: string
  raw_responses?: RawResponseData[]
  [key: string]: any // For dynamic access
}

interface EditableContent {
  [key: string]: string | undefined;
}

// #endregion --- TYPE DEFINITIONS ---

// #region --- DATA FETCHING & RECORDING ---

async function getCustomReportData(supabase: any, surveyId: string, sections: string[]): Promise<ReportData> {
  const dataSections = sections.filter((s) => s !== "executive_summary" && s !== "recommendations" && s !== "raw_responses")
  if (dataSections.length === 0) return {}

  const { data, error } = await supabase.rpc("get_custom_report_data", {
    p_survey_id: surveyId,
    p_sections: dataSections,
  })
  if (error) throw new Error(`Failed to fetch custom report data: ${error.message}`)
  return data
}

async function getRawResponses(supabase: any, surveyId: string): Promise<RawResponseData[]> {
    // Step 1: Get all survey_response IDs for the given surveyId
    const { data: responses, error: responsesError } = await supabase
        .from('survey_responses')
        .select('id')
        .eq('survey_id', surveyId);

    if (responsesError) {
        throw new Error(`Failed to fetch survey responses: ${responsesError.message}`);
    }

    if (!responses || responses.length === 0) {
        return [];
    }

    const responseIds = responses.map(r => r.id);

    // Step 2: Get all question_responses for the fetched responseIds
    const { data, error } = await supabase
        .from('question_responses')
        .select(`
            answer_text,
            answer_data,
            file_url,
            question:questions(question_text),
            survey_response:survey_responses(id)
        `)
        .in('survey_response_id', responseIds);


    if (error) {
        throw new Error(`Failed to fetch raw responses: ${error.message}`);
    }

    // @ts-ignore
    return data.map(r => {
        let answer: string | string[] = "No Answer";
        if (r.file_url) {
            answer = r.file_url;
        } else if (r.answer_text) {
            answer = r.answer_text;
        } else if (r.answer_data) {
            // Handle array or object data
            if (Array.isArray(r.answer_data)) {
                answer = r.answer_data.join(', ');
            } else if (typeof r.answer_data === 'object' && r.answer_data !== null) {
                answer = Object.values(r.answer_data).join(', ');
            } else {
                answer = String(r.answer_data);
            }
        }

        return {
            question: r.question.question_text,
            answer: answer,
            respondent_id: r.survey_response.id.toString().substring(0, 8)
        };
    });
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

// #region --- PPTX GENERATION ---

function addPptxTitleSlide(pptx: pptxgen, data: ReportData) {
  const slide = pptx.addSlide()
  const overview = data.study_overview
  slide.addText(overview?.project_name || "Survey Report", {
    x: 0.5,
    y: 2.0,
    fontSize: 32,
    bold: true,
    w: "90%",
    align: "center",
  })
  if (overview?.company_name) {
    slide.addText(`Report for ${overview.company_name}`, {
      x: 0.5,
      y: 2.8,
      fontSize: 20,
      w: "90%",
      align: "center",
    })
  }
  if (overview?.total_responses !== undefined) {
    slide.addText(`Total Responses: ${overview.total_responses}`, {
      x: 0.5,
      y: 3.3,
      fontSize: 14,
      w: "90%",
      align: "center",
      color: "666666",
    })
  }
}

function addPptxSectionSlides(pptx: pptxgen, title: string, questions: QuestionData[]) {
  const titleSlide = pptx.addSlide();
  titleSlide.addText(title, { x: 0.5, y: 2.5, fontSize: 36, bold: true, w: "90%", align: "center" });

  questions.forEach((q) => {
    const questionSlide = pptx.addSlide();
    questionSlide.addText(q.question, { x: 0.5, y: 0.3, fontSize: 18, bold: true, w: "90%" });

    if (q.answers.length === 0) {
      questionSlide.addText("No responses for this question.", { x: 0.5, y: 1.0, fontSize: 12 });
      return;
    }

    const isQuantitative = q.answers[0] && typeof q.answers[0].count !== 'undefined';

    if (isQuantitative) {
      const tableBody = q.answers.map((ans) => [ans.answer, ans.count, `${ans.percentage}%`]);
      questionSlide.addTable([["Answer", "Count", "Percentage"], ...tableBody], {
        x: 0.5, y: 1.0, w: 9.0, fontSize: 12,
        border: { type: "solid", pt: 1 },
        autoPage: true, rowH: 0.4, colW: [6, 1.5, 1.5],
      });
    } else {
      // Qualitative data
      const tableBody = q.answers.map((ans: any) => [ans.answer || ans]);
      questionSlide.addTable([["Response"], ...tableBody], {
        x: 0.5, y: 1.0, w: 9.0, fontSize: 12,
        border: { type: "solid", pt: 1 },
        autoPage: true, rowH: 0.4, colW: [9],
      });
    }
  });
}

function addPptxRawResponsesSlide(pptx: pptxgen, title: string, responses: RawResponseData[]) {
    const slide = pptx.addSlide();
    slide.addText(title, { x: 0.5, y: 0.3, fontSize: 24, bold: true, w: "90%" });

    const tableBody = responses.map(r => [
        r.respondent_id,
        r.question,
        Array.isArray(r.answer) ? r.answer.join(", ") : r.answer
    ]);

    slide.addTable([["Respondent ID", "Question", "Answer"], ...tableBody], {
        x: 0.5,
        y: 1.0,
        w: 9.0,
        fontSize: 10,
        border: { type: "solid", pt: 1 },
        autoPage: true,
        rowH: 0.4,
        colW: [1.5, 3.5, 4],
    });
}


function addPptxContentSlide(pptx: pptxgen, title: string, content: string) {
  const slide = pptx.addSlide()
  slide.addText(title, { x: 0.5, y: 0.3, fontSize: 24, bold: true, w: "90%" })
  const plainText = htmlToText(content)
  slide.addText(plainText, { x: 0.5, y: 1.0, fontSize: 12, w: "90%", h: "75%", align: "left" })
}

async function createPptx(data: ReportData, sections: string[]): Promise<Blob> {
  const pptx = new pptxgen()
  pptx.layout = "LAYOUT_WIDE"
  const logoBase64 = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAQAAAACQBAMAAAAVTaiiAAAAMFBMVEUAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABaPxwLAAAAD3RSTlMA3yCAQMAQ759gUDBwkK/koHcMAAABqElEQVR42u3YvUozURAG4Dcnuvoln3w/hSAWuxaCnQFFywRsBYM34IIXoChY2ETtBMGAjY2od2DuwMLCW/AqdP3HwvFEg6ybbUSYAX0fmOY0Oww77J4XREREREREREREREREXxOcX8Sw1BIZhiHXEHmIYKdfvDrs9Im3DDt/xLvCJ3y3CQyItwE7LhRJIhgaEZmHqZkzGCo14fWcwErhMQLcwiCsVKUCFOUGRgJJ4IUJrIw9wZsz3IMavDJ+qmIFHYunsDCeHOFVOVyBhV3pNNAjdzDgwkd0XCYxDBTfBz8yBRMxLAXWzfRvIWW0Dm2H0sS7UuMW2sL0hcQ11Pcg2L1BSvU5grJSHSm9NfwwLkZGEEFTYQgZx4PQVJUjfPBL98/QSZK3loqmn5AxtwpNromM3xH0zE4ix8wklIyK/EeXVvtUhQvbyVReXqXzQegkU7mnFWgoiLeWGxf9hYK3R11jbyJK17heXtUn3j0WpJauJb0JDIhXzzbQq5dXtd93qWHz34cqi15e1RJZR5djxdz6YCdGF7e/HYOIiIiIiIiIiIiIiOjzXgA1X7Msl1OuJQAAAABJRU5ErkJggg=="

  // Master slide branding
  pptx.defineSlideMaster({
    title: "MASTER_SLIDE",
    background: { color: "FFFFFF" },
    objects: [{ image: { data: logoBase64, x: "90%", y: "90%", w: "8%", h: "8%" } }],
  })

  addPptxTitleSlide(pptx, data)

  for (const sectionKey of sections) {
    const sectionData = data[sectionKey]
    if (!sectionData) continue

    const title = sectionTitleMap[sectionKey as keyof typeof sectionTitleMap] || "Unnamed Section"

    if (sectionKey === "executive_summary" || sectionKey === "recommendations") {
      if (typeof sectionData === "string" && sectionData.trim() !== "") {
        addPptxContentSlide(pptx, title, sectionData)
      }
    } else if (sectionKey === "raw_responses" && Array.isArray(sectionData)) {
        addPptxRawResponsesSlide(pptx, title, sectionData as RawResponseData[]);
    } else if (sectionKey === "respondent_profile" && Array.isArray(sectionData)) {
      addPptxSectionSlides(pptx, title, sectionData as RespondentProfileData[])
    } else if (Array.isArray(sectionData)) {
      addPptxSectionSlides(pptx, title, sectionData as QuestionData[])
    }
  }

  return pptx.write("blob")
}

// #endregion --- PPTX GENERATION ---

// #region --- PDF GENERATION ---

function addPdfTitlePage(doc: jsPDF, data: ReportData) {
  const overview = data.study_overview
  doc.setFontSize(22)
  doc.text(overview?.project_name || "Survey Report", 105, 40, { align: "center" })
  if (overview?.company_name) {
    doc.setFontSize(16)
    doc.text(`Report for: ${overview.company_name}`, 105, 55, { align: "center" })
  }
  if (overview?.total_responses !== undefined) {
    doc.setFontSize(12)
    doc.text(`Total Responses: ${overview.total_responses}`, 105, 65, { align: "center" })
  }
}

function addPdfSection(doc: jsPDF, title: string, questions: QuestionData[]) {
  doc.addPage()
  doc.setFontSize(18)
  doc.text(title, 14, 22)
  let y = 35

  questions.forEach((q) => {
    if (y > 250) {
      doc.addPage()
      y = 22
    }
    doc.setFontSize(14)
    doc.text(q.question, 14, y, { maxWidth: 180 })
    y += 8

    if (q.answers.length === 0) {
      doc.setFontSize(10)
      doc.text("(No responses for this question)", 14, y)
      y += 15
      return // continue to next question
    }

    const isQuantitative = q.answers[0] && typeof q.answers[0].count !== 'undefined';

    if (isQuantitative) {
      const tableBody = q.answers.map((ans) => [ans.answer, ans.count, `${ans.percentage}%`])
      doc.autoTable({
        startY: y,
        head: [["Answer", "Count", "Percentage"]],
        body: tableBody,
        theme: "striped",
        headStyles: { fillColor: [41, 128, 185] },
      })
      y = (doc as any).lastAutoTable.finalY + 15
    } else {
      // It's qualitative data. The `answers` array could contain strings or objects like { answer: "..." }.
      // We handle both cases by checking for `ans.answer` first, falling back to `ans` itself.
      const tableBody = q.answers.map((ans: any) => [ans.answer || ans])
      doc.autoTable({
        startY: y,
        head: [["Response"]],
        body: tableBody,
        theme: "striped",
        headStyles: { fillColor: [41, 128, 185] },
      })
      y = (doc as any).lastAutoTable.finalY + 15
    }
  })
}

function addPdfRawResponsesPage(doc: jsPDF, title: string, responses: RawResponseData[]) {
    doc.addPage();
    doc.setFontSize(18);
    doc.text(title, 14, 22);

    const tableBody = responses.map(r => [
        r.respondent_id,
        r.question,
        Array.isArray(r.answer) ? r.answer.join(", ") : r.answer
    ]);

    doc.autoTable({
        startY: 30,
        head: [["Respondent ID", "Question", "Answer"]],
        body: tableBody,
        theme: "striped",
        headStyles: { fillColor: [41, 128, 185] },
        columnStyles: {
            0: { cellWidth: 25 },
            1: { cellWidth: 70 },
            2: { cellWidth: 'auto' },
        },
        didDrawPage: (data) => {
            // Header
            doc.setFontSize(18);
            doc.text(title, 14, 22);
        }
    });
}

function addPdfContentSection(doc: jsPDF, title: string, content: string) {
  doc.addPage()
  doc.setFontSize(18)
  doc.text(title, 14, 22)
  doc.setFontSize(12)
  const plainText = htmlToText(content, {
    wordwrap: 180,
  })
  const splitContent = doc.splitTextToSize(plainText, 180)
  doc.text(splitContent, 14, 35)
}

async function createPdf(data: ReportData, sections: string[]): Promise<Blob> {
  const doc = new jsPDF()
  addPdfTitlePage(doc, data)

  for (const sectionKey of sections) {
    const sectionData = data[sectionKey]
    if (!sectionData) continue

    const title = sectionTitleMap[sectionKey as keyof typeof sectionTitleMap] || "Unnamed Section"

    if (typeof sectionData === "string") {
      if (sectionData.trim() !== "") {
        addPdfContentSection(doc, title, sectionData)
      }
    } else if (sectionKey === "raw_responses" && Array.isArray(sectionData)) {
        addPdfRawResponsesPage(doc, title, sectionData as RawResponseData[]);
    } else if (sectionKey === "respondent_profile" && Array.isArray(sectionData)) {
      addPdfSection(doc, title, sectionData as RespondentProfileData[])
    } else if (Array.isArray(sectionData)) {
      addPdfSection(doc, title, sectionData as QuestionData[])
    }
  }

  return doc.output("blob")
}

// #endregion --- PDF GENERATION ---

// #region --- EXCEL GENERATION ---

function addExcelSheet(workbook: XLSX.WorkBook, sheetName: string, questions: QuestionData[]) {
  let worksheet_data: any[] = []
  questions.forEach((q, i) => {
    if (i > 0) worksheet_data.push([]) // Add space between questions
    worksheet_data.push([q.question])
    worksheet_data.push(["Answer", "Count", "Percentage"])
    q.answers.forEach((a) => worksheet_data.push([a.answer, a.count, a.percentage]))
  })
  const worksheet = XLSX.utils.aoa_to_sheet(worksheet_data)
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.substring(0, 31))
}

function addExcelContentSheet(workbook: XLSX.WorkBook, sheetName: string, content: string) {
  const worksheet = XLSX.utils.aoa_to_sheet([[content]])
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.substring(0, 31))
}

function addExcelRawResponsesSheet(workbook: XLSX.WorkBook, sheetName: string, responses: RawResponseData[]) {
  const worksheet_data = [
    ["Respondent ID", "Question", "Answer"]
  ];
  responses.forEach(r => {
    worksheet_data.push([
      r.respondent_id,
      r.question,
      Array.isArray(r.answer) ? r.answer.join(", ") : r.answer
    ]);
  });
  const worksheet = XLSX.utils.aoa_to_sheet(worksheet_data);
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.substring(0, 31));
}

async function createExcel(data: ReportData, sections: string[]): Promise<string> {
  const workbook = XLSX.utils.book_new()

  // Overview Sheet
  if (data.study_overview) {
    const overview = data.study_overview
    const summary_ws_data = [
      ["Project Name", overview.project_name],
      ["Company", overview.company_name],
      ["Total Responses", overview.total_responses],
      ["Methodology", overview.methodology],
    ]
    const summary_ws = XLSX.utils.aoa_to_sheet(summary_ws_data)
    XLSX.utils.book_append_sheet(workbook, summary_ws, "Overview")
  }

  // Data Sheets
  for (const sectionKey of sections) {
    const sectionData = data[sectionKey]
    if (!sectionData) continue

    const title = sectionTitleMap[sectionKey as keyof typeof sectionTitleMap] || "Unnamed Section"

    if (sectionKey === "executive_summary" || sectionKey === "recommendations") {
      if (typeof sectionData === "string" && sectionData.trim() !== "") {
        addExcelContentSheet(workbook, title, sectionData)
      }
    } else if (sectionKey === "raw_responses" && Array.isArray(sectionData)) {
        addExcelRawResponsesSheet(workbook, title, sectionData as RawResponseData[]);
    } else if (Array.isArray(sectionData)) {
      addExcelSheet(workbook, title, sectionData as QuestionData[])
    }
  }

  return XLSX.write(workbook, { bookType: "xlsx", type: "base64" })
}

// #endregion --- EXCEL GENERATION ---

// #region --- MAIN EXPORTED ACTION ---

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
    const reportData: ReportData = await getCustomReportData(supabase, surveyId, sections)

    if (sections.includes("raw_responses")) {
        reportData.raw_responses = await getRawResponses(supabase, surveyId);
    }

    // Overwrite fetched data with editable content where provided
    sections.forEach(sectionKey => {
      if (editableContent[sectionKey]) {
        reportData[sectionKey] = editableContent[sectionKey];
      }
    });

    const hasData = Object.values(reportData).some(value => {
        if (Array.isArray(value)) return value.length > 0;
        if (typeof value === 'object' && value !== null) return Object.keys(value).length > 0;
        return value !== undefined && value !== null && value !== '';
    });

    if (!hasData) {
      return { error: "No response data available to generate this report." }
    }


    let fileContent: string | Blob
    let fileName: string
    let mimeType: string

    const baseFileName = `${reportData.study_overview?.project_name?.replace(/ /g, "_") || "Survey"}_Report`

    switch (format) {
      case "pptx":
        fileContent = await createPptx(reportData, sections)
        fileName = `${baseFileName}.pptx`
        mimeType = "application/vnd.openxmlformats-officedocument.presentationml.presentation"
        break
      case "pdf":
        fileContent = await createPdf(reportData, sections)
        fileName = `${baseFileName}.pdf`
        mimeType = "application/pdf"
        break
      case "excel":
        fileContent = await createExcel(reportData, sections)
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

    if (fileContent instanceof Blob) {
      const buffer = Buffer.from(await fileContent.arrayBuffer())
      return {
        fileContent: buffer.toString("base64"),
        fileName,
        mimeType,
      }
    }

    return {
      fileContent: fileContent,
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
    const report = await generateCustomReport(
      surveyId,
      sections,
      format,
      editableContent
    );

    if (report.error) {
      throw new Error(report.error);
    }

    const supabase = createServiceRoleClient();
    if (!supabase) {
      throw new Error("Failed to create Supabase service client for sharing. Check environment variables.");
    }
    const { data, error } = await supabase.functions.invoke("send-report", {
      recipients,
      fileName: report.fileName,
      fileContent: report.fileContent,
      mimeType: report.mimeType,
      reportTitle,
    });

    if (error) {
      throw new Error(`Failed to send report: ${error.message}`);
    }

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
