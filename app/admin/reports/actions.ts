"use server"

import { createClient, createServiceRoleClient } from "@/lib/supabase/server"
import { logUserAction } from "@/lib/server/audit-log"
import jsPDF from "jspdf"
import autoTable from "jspdf-autotable"
import pptxgen from "pptxgenjs"
import * as XLSX from "xlsx"
import { sectionTitleMap } from "@/lib/utils"
const { htmlToText } = require("html-to-text")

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

// #region --- PPTX GENERATION ---

function addPptxTitleSlide(pptx: pptxgen, data: ReportData) {
  const slide = pptx.addSlide()
  const overview = data.study_overview
  slide.addText(overview?.project_name || "Survey Report", {
    x: 0.5,
    y: 1.5,
    fontSize: 32,
    bold: true,
    w: "90%",
    align: "center",
  })
  if (overview?.company_name) {
    slide.addText(`Report for ${overview.company_name}`, {
      x: 0.5,
      y: 2.3,
      fontSize: 20,
      w: "90%",
      align: "center",
    })
  }

  // Adding a table for the overview stats for better alignment
  if (overview) {
    const tableBody = [
      [
        { text: "Total Responses", options: { bold: true } },
        overview.total_responses.toString(),
      ],
      [
        { text: "Completed Responses", options: { bold: true } },
        overview.completed_responses.toString(),
      ],
      [
        { text: "Completion Rate", options: { bold: true } },
        `${Math.round(overview.completion_rate || 0)}%`,
      ],
       [
        { text: "Total Questions", options: { bold: true } },
        overview.total_questions.toString(),
      ],
      [
        { text: "Status", options: { bold: true } },
        overview.status.charAt(0).toUpperCase() + overview.status.slice(1),
      ],
    ]
    slide.addTable(tableBody, {
      x: 2.5,
      y: 3.0,
      w: 5.0,
      rowH: 0.4,
      colW: [2.5, 2.5],
      border: { type: "none" },
      fontSize: 12,
      align: "center",
      valign: "middle",
    })
  }
}

function addPptxSectionSlides(pptx: pptxgen, title: string, questions: QuestionData[]) {
  const titleSlide = pptx.addSlide()
  titleSlide.addText(title || "Section", { x: 0.5, y: 2.5, fontSize: 36, bold: true, w: "90%", align: "center" })

  questions.forEach((q) => {
    const questionSlide = pptx.addSlide()
    // Ensure question text is not null
    questionSlide.addText(q.question || "No question text", { x: 0.5, y: 0.3, fontSize: 18, bold: true, w: "90%" })

    if (!q.answers || q.answers.length === 0) {
      questionSlide.addText("No responses for this question.", { x: 0.5, y: 1.0, fontSize: 12 })
      return
    }

    const isQuantitative = q.answers[0] && typeof q.answers[0].count !== "undefined"

    if (isQuantitative) {
      // Ensure answer text is not null
      const tableBody = q.answers.map((ans) => [ans.answer || "", ans.count, `${ans.percentage}%`])
      questionSlide.addTable([["Answer", "Count", "Percentage"], ...tableBody], {
        x: 0.5,
        y: 1.0,
        w: 9.0,
        fontSize: 12,
        border: { type: "solid", pt: 1 },
        autoPage: true,
        rowH: 0.4,
        colW: [6, 1.5, 1.5],
      })
    } else {
      // Qualitative data
      // Ensure answer text is not null
      const tableBody = q.answers.map((ans: any) => [(ans.respondent_id || "N/A").substring(0, 8), ans.answer || "No Answer"])
      questionSlide.addTable([["Respondent ID", "Response"], ...tableBody], {
        x: 0.5,
        y: 1.0,
        w: 9.0,
        fontSize: 10,
        border: { type: "solid", pt: 1 },
        autoPage: true,
        rowH: 0.4,
        colW: [2, 7],
      })
    }
  })
}

function addPptxContentSlide(pptx: pptxgen, title: string, content: string) {
  const slide = pptx.addSlide()
  slide.addText(title, { x: 0.5, y: 0.3, fontSize: 24, bold: true, w: "90%" })
  const plainText = content ? htmlToText(content) : ""
  slide.addText(plainText, { x: 0.5, y: 1.0, fontSize: 12, w: "90%", h: "75%", align: "left" })
}

function addPptxQuestionAnalysis(pptx: pptxgen, title: string, questions: QuestionAnalysisData[]) {
  const titleSlide = pptx.addSlide()
  titleSlide.addText(title, { x: 0.5, y: 2.5, fontSize: 36, bold: true, w: "90%", align: "center" })

  questions.forEach((q) => {
    const questionSlide = pptx.addSlide()
    questionSlide.addText(`Q${q.order_index + 1}: ${q.question_text}`, { x: 0.5, y: 0.3, fontSize: 18, bold: true, w: "90%" })
    questionSlide.addText(`${q.question_type.replace(/_/g, " ")} | ${q.responses_count} responses`, { x: 0.5, y: 0.7, fontSize: 10, color: "666666" })

    if ((!q.answer_data || q.answer_data.length === 0) && (!q.individual_responses || q.individual_responses.length === 0)) {
      questionSlide.addText("No responses for this question.", { x: 0.5, y: 1.5, fontSize: 12 })
      return
    }

    // Aggregated Data
    if (q.answer_data && q.answer_data.length > 0) {
        const isQualitative = q.question_type.includes("text") || q.question_type.includes("upload")
        if (isQualitative) {
            const tableBody = q.answer_data.map((ans) => [ans.answer || "No response"])
            questionSlide.addTable([["Aggregated Response"], ...tableBody], {
                x: 0.5, y: 1.2, w: 9.0, fontSize: 10,
                border: { type: "solid", pt: 1 },
                autoPage: true, rowH: 0.4, colW: [9],
            })
        } else {
            const tableBody = q.answer_data.map((ans) => [ans.answer || "", ans.count, `${ans.percentage}%`])
            questionSlide.addTable([["Answer", "Count", "Percentage"], ...tableBody], {
                x: 0.5, y: 1.2, w: 9.0, fontSize: 12,
                border: { type: "solid", pt: 1 },
                autoPage: true, rowH: 0.4, colW: [6, 1.5, 1.5],
            })
        }
    }

    // Individual Responses Slide
    if (q.individual_responses && q.individual_responses.length > 0) {
        const individualResponsesSlide = pptx.addSlide()
        individualResponsesSlide.addText(`Individual Responses for: Q${q.order_index + 1}`, { x: 0.5, y: 0.3, fontSize: 16, bold: true, w: "90%" })

        const individualResponsesBody = q.individual_responses.map((res) => [res.answer || "No response"])
        individualResponsesSlide.addTable([["Response"]], {
            x: 0.5, y: 1.0, w: 9.0, fontSize: 10,
            border: { type: "solid", pt: 1 },
            autoPage: true, rowH: 0.4, colW: [9],
        })
        individualResponsesSlide.addTable(individualResponsesBody, {
            x: 0.5, y: 1.4, w: 9.0, fontSize: 10,
            border: { type: "solid", pt: 1 },
            autoPage: true, rowH: 0.4, colW: [9],
        })
    }
  })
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

  if (data.study_overview) {
    addPptxTitleSlide(pptx, data)
  }

  for (const sectionKey of sections) {
    if (sectionKey === 'study_overview') continue; // Skip study_overview as it's handled by the title slide
    const sectionData = data[sectionKey]
    if (!sectionData) continue

    const title = sectionTitleMap[sectionKey as keyof typeof sectionTitleMap] || "Unnamed Section"

    if (sectionKey === "executive_summary" || sectionKey === "recommendations") {
      if (typeof sectionData === "string" && sectionData.trim() !== "") {
        addPptxContentSlide(pptx, title, sectionData)
      }
    } else if (sectionKey === "question_analysis" && Array.isArray(sectionData)) {
      addPptxQuestionAnalysis(pptx, title, sectionData as QuestionAnalysisData[])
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

  if (overview) {
    const startY = 70
    const lineHeight = 7
    // Safely format status, providing a default
    const status = overview.status ? overview.status.charAt(0).toUpperCase() + overview.status.slice(1) : 'N/A';
    const stats = [
      `Total Responses: ${overview.total_responses || 0}`,
      `Completed Responses: ${overview.completed_responses || 0}`,
      `Completion Rate: ${Math.round(overview.completion_rate || 0)}%`,
      `Total Questions: ${overview.total_questions || 0}`,
      `Status: ${status}`,
    ]

    doc.setFontSize(12)
    stats.forEach((stat, index) => {
      doc.text(stat, 105, startY + index * lineHeight, { align: "center" })
    })
  }
}

function addPdfSection(doc: jsPDF, title: string, questions: QuestionData[]) {
  doc.addPage()
  doc.setFontSize(18)
  doc.text(title || "Section", 14, 22)
  let y = 35

  questions.forEach((q) => {
    if (y > 250) {
      doc.addPage()
      y = 22
    }
    doc.setFontSize(14)
    // Ensure question text is not null
    doc.text(q.question || "No question text", 14, y, { maxWidth: 180 })
    y += 8

    if (!q.answers || q.answers.length === 0) {
      doc.setFontSize(10)
      doc.text("(No responses for this question)", 14, y)
      y += 15
      return // continue to next question
    }

    const isQuantitative = q.answers[0] && typeof q.answers[0].count !== "undefined"

    if (isQuantitative) {
      // Ensure answer text is not null
      const tableBody = q.answers.map((ans) => [ans.answer || "", ans.count, `${ans.percentage}%`])
      autoTable(doc, {
        startY: y,
        head: [["Answer", "Count", "Percentage"]],
        body: tableBody,
        theme: "striped",
        headStyles: { fillColor: [41, 128, 185] },
      })
      y = (doc as any).lastAutoTable.finalY + 15
    } else {
      // Qualitative data
      // Ensure answer text is not null
      const tableBody = q.answers.map((ans: any) => [(ans.respondent_id || "N/A").substring(0, 8), ans.answer || "No Answer"])
      autoTable(doc, {
        startY: y,
        head: [["Respondent ID", "Response"]],
        body: tableBody,
        theme: "striped",
        headStyles: { fillColor: [41, 128, 185] },
        columnStyles: { 0: { cellWidth: 25 }, 1: { cellWidth: "auto" } },
      })
      y = (doc as any).lastAutoTable.finalY + 15
    }
  })
}

function addPdfContentSection(doc: jsPDF, title: string, content: string) {
  doc.addPage()
  doc.setFontSize(18)
  doc.text(title, 14, 22)
  doc.setFontSize(12)
  const plainText = content ? htmlToText(content, {
    wordwrap: 180,
  }) : ""
  const splitContent = doc.splitTextToSize(plainText, 180)
  doc.text(splitContent, 14, 35)
}

function addPdfQuestionAnalysis(doc: jsPDF, title: string, questions: QuestionAnalysisData[]) {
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
    doc.text(`Q${q.order_index + 1}: ${q.question_text}`, 14, y, { maxWidth: 180 })
    y += 6
    doc.setFontSize(9)
    doc.setTextColor(100)
    doc.text(`${q.question_type.replace(/_/g, " ")} | ${q.responses_count} responses`, 14, y)
    y += 8
    doc.setTextColor(0)

    if ((!q.answer_data || q.answer_data.length === 0) && (!q.individual_responses || q.individual_responses.length === 0)) {
      doc.setFontSize(10)
      doc.text("(No responses for this question)", 14, y)
      y += 15
      return
    }

    // Aggregated Data
    if (q.answer_data && q.answer_data.length > 0) {
        doc.setFontSize(12)
        doc.text("Aggregated Analysis", 14, y)
        y += 6

        const isQualitative = q.question_type.includes("text") || q.question_type.includes("upload")
        if (isQualitative) {
            const tableBody = q.answer_data.map((ans) => [ans.answer || "No response"])
            autoTable(doc, {
                startY: y,
                head: [["Response"]],
                body: tableBody,
                theme: "striped",
                headStyles: { fillColor: [41, 128, 185] },
                columnStyles: { 0: { cellWidth: 'auto' } },
            })
        } else {
            const tableBody = q.answer_data.map((ans) => [ans.answer || "", ans.count, `${ans.percentage}%`])
            autoTable(doc, {
                startY: y,
                head: [["Answer", "Count", "Percentage"]],
                body: tableBody,
                theme: "striped",
                headStyles: { fillColor: [41, 128, 185] },
            })
        }
        y = (doc as any).lastAutoTable.finalY + 10
    }


    // Individual Responses
    if (q.individual_responses && q.individual_responses.length > 0) {
        if (y > 250) { // Check for page break before adding the next table
            doc.addPage()
            y = 22
        }
        doc.setFontSize(12)
        doc.text("Individual Responses", 14, y)
        y += 6

        const individualResponsesBody = q.individual_responses.map((res) => [res.answer])
        autoTable(doc, {
            startY: y,
            head: [["Response"]],
            body: individualResponsesBody,
            theme: "striped",
            headStyles: { fillColor: [80, 80, 80] },
            columnStyles: { 0: { cellWidth: 'auto' } },
        })
        y = (doc as any).lastAutoTable.finalY + 15
    }
  })
}

async function createPdf(data: ReportData, sections: string[]): Promise<Blob> {
  const doc = new jsPDF()
  if (data.study_overview) {
    addPdfTitlePage(doc, data)
  }

  for (const sectionKey of sections) {
    if (sectionKey === 'study_overview') continue; // Skip study_overview as it's handled by the title page
    const sectionData = data[sectionKey]
    if (!sectionData) continue

    const title = sectionTitleMap[sectionKey as keyof typeof sectionTitleMap] || "Unnamed Section"

    if (typeof sectionData === "string") {
      if (sectionData.trim() !== "") {
        addPdfContentSection(doc, title, sectionData)
      }
    } else if (sectionKey === "question_analysis" && Array.isArray(sectionData)) {
      addPdfQuestionAnalysis(doc, title, sectionData as QuestionAnalysisData[])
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
  let worksheet_data: any[] = []
  questions.forEach((q, i) => {
    if (i > 0) worksheet_data.push([]) // Spacer
    worksheet_data.push([`Q${q.order_index + 1}: ${q.question_text}`])
    worksheet_data.push([`Type: ${q.question_type.replace(/_/g, " ")}`, `Responses: ${q.responses_count}`])

    if ((!q.answer_data || q.answer_data.length === 0) && (!q.individual_responses || q.individual_responses.length === 0)) {
      worksheet_data.push(["No responses for this question."])
      return
    }

    // Aggregated Data
    if (q.answer_data && q.answer_data.length > 0) {
        worksheet_data.push([])
        worksheet_data.push(["Aggregated Analysis"])
        const isQualitative = q.question_type.includes("text") || q.question_type.includes("upload")
        if (isQualitative) {
            worksheet_data.push(["Response"])
            q.answer_data.forEach((a) => worksheet_data.push([a.answer || "No response"]))
        } else {
            worksheet_data.push(["Answer", "Count", "Percentage"])
            q.answer_data.forEach((a) => worksheet_data.push([a.answer, a.count, a.percentage]))
        }
    }

    // Individual Responses
    if (q.individual_responses && q.individual_responses.length > 0) {
        worksheet_data.push([])
        worksheet_data.push(["Individual Responses"])
        worksheet_data.push(["Response"])
        q.individual_responses.forEach((res) => worksheet_data.push([res.answer || "No response"]))
    }
  })
  const worksheet = XLSX.utils.aoa_to_sheet(worksheet_data)
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.substring(0, 31))
}


async function createExcel(data: ReportData, sections: string[]): Promise<string> {
  const workbook = XLSX.utils.book_new()

  // Overview Sheet
  if (data.study_overview) {
    const overview = data.study_overview
    const summary_ws_data = [
      ["Project Name", overview.project_name],
      ["Company", overview.company_name],
      ["Methodology", overview.methodology],
      [], // Spacer
      ["Status", overview.status.charAt(0).toUpperCase() + overview.status.slice(1)],
      ["Total Questions", overview.total_questions],
      ["Total Responses", overview.total_responses],
      ["Completed Responses", overview.completed_responses],
      ["Completion Rate", `${Math.round(overview.completion_rate || 0)}%`],
    ]
    const summary_ws = XLSX.utils.aoa_to_sheet(summary_ws_data)
    XLSX.utils.book_append_sheet(workbook, summary_ws, "Overview")
  }

  // Data Sheets
  for (const sectionKey of sections) {
    if (sectionKey === 'study_overview') continue; // Skip study_overview as it's already handled
    const sectionData = data[sectionKey]
    if (!sectionData) continue

    const title = sectionTitleMap[sectionKey as keyof typeof sectionTitleMap] || "Unnamed Section"

    if (sectionKey === "executive_summary" || sectionKey === "recommendations") {
      if (typeof sectionData === "string" && sectionData.trim() !== "") {
        addExcelContentSheet(workbook, title, sectionData)
      }
    } else if (sectionKey === "question_analysis" && Array.isArray(sectionData)) {
      addExcelQuestionAnalysisSheet(workbook, title, sectionData as QuestionAnalysisData[])
    } else if (Array.isArray(sectionData)) {
      addExcelSheet(workbook, title, sectionData as QuestionData[])
    }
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

    let processedSections = [...sections];
    if (processedSections.includes("full_results")) {
      processedSections.push("question_analysis", "raw_responses");
      processedSections = [...new Set(processedSections)].filter(s => s !== "full_results");
    }

    // Always fetch study_overview data
    const reportData: ReportData = await getCustomReportData(supabase, surveyId, [...new Set([...processedSections, 'study_overview'])])

    // Overwrite fetched data with editable content where provided
    sections.forEach(sectionKey => {
      if (editableContent[sectionKey]) {
        try {
          // Try to parse the content as JSON. If it works, it's structured data.
          const parsedContent = JSON.parse(editableContent[sectionKey] as string);
          reportData[sectionKey] = parsedContent;
        } catch (e) {
          // If parsing fails, treat it as plain text (for executive_summary, etc.)
          reportData[sectionKey] = editableContent[sectionKey];
        }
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
        fileContent = await createPptx(reportData, processedSections)
        fileName = `${baseFileName}.pptx`
        mimeType = "application/vnd.openxmlformats-officedocument.presentationml.presentation"
        break
      case "pdf":
        fileContent = await createPdf(reportData, processedSections)
        fileName = `${baseFileName}.pdf`
        mimeType = "application/pdf"
        break
      case "excel":
        fileContent = await createExcel(reportData, processedSections)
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
    const { data, error: functionError } = await supabase.functions.invoke("send-report", {
      recipients,
      fileName: report.fileName,
      fileUrl: urlData.signedUrl, // Pass the URL instead of the content
      reportTitle,
    });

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