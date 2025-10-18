"use server"

import { createClient, createServiceRoleClient } from "@/lib/supabase/server"
import { logUserAction } from "@/lib/server/audit-log"
import jsPDF from "jspdf"
import autoTable from "jspdf-autotable"
import pptxgen from "pptxgenjs"
import * as XLSX from "xlsx"
import { sectionTitleMap } from "@/lib/utils"
import puppeteer from "puppeteer"
import { cookies } from "next/headers"
const { htmlToText } = require("html-to-text")

const QUALITATIVE_QUESTION_TYPES = [
  "text_short",
  "text_long",
  "email",
  "picture_upload",
  "video_upload",
  "audio_recording",
]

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
  const slide = pptx.addSlide({ masterName: "MASTER_SLIDE" })
  const overview = data.study_overview

  slide.addText(overview?.project_name || "Survey Report", {
    x: 0.5,
    y: 0.2,
    w: "90%",
    align: "center",
    fontSize: 24,
    bold: true,
  })
  slide.addText("Survey Results & Analytics", {
    x: 0.5,
    y: 0.6,
    w: "90%",
    align: "center",
    fontSize: 14,
    color: "666666",
  })

  if (overview) {
    // Summary Cards
    const cardData = [
      { title: "Total Responses", value: (overview.total_responses ?? 0).toString(), color: "3B82F6" },
      { title: "Completion Rate", value: `${Math.round(overview.completion_rate || 0)}%`, color: "EF4444" },
      { title: "Questions", value: (overview.total_questions ?? 0).toString(), color: "F97316" },
      {
        title: "Status",
        value: (overview.status ?? "").charAt(0).toUpperCase() + (overview.status ?? "").slice(1),
        color: "22C55E"
      },
    ]
    const cardW = 2.2
    let cardX = 0.5
    cardData.forEach(card => {
      slide.addShape(pptx.ShapeType.rect, {
        x: cardX, y: 1.2, w: cardW, h: 1,
        fill: { color: "FFFFFF" },
        line: { color: "E5E7EB", width: 1 },
      })
      slide.addShape(pptx.ShapeType.rect, {
        x: cardX, y: 1.2, w: 0.1, h: 1,
        fill: { color: card.color },
        line: { color: card.color }
      })
      slide.addText(card.title, { x: cardX + 0.2, y: 1.4, w: cardW - 0.3, fontSize: 10, color: "666666" })
      slide.addText(card.value, {
        x: cardX + 0.2, y: 1.7, w: cardW - 0.3, fontSize: 18, bold: true, color: card.color
      })
      cardX += cardW + 0.2
    })

    // Response Progress
    slide.addText("Response Progress", { x: 0.5, y: 2.8, fontSize: 14, bold: true })
    slide.addText("Survey completion overview", { x: 0.5, y: 3.1, fontSize: 10, color: "666666" })
    slide.addText(`Completion Rate: ${Math.round(overview.completion_rate || 0)}%`, { x: 0.5, y: 3.5, fontSize: 10 })

    // Progress Bar
    slide.addShape(pptx.ShapeType.rect, { x: 0.5, y: 3.8, w: 9, h: 0.2, fill: { color: "E5E7EB" } })
    slide.addShape(pptx.ShapeType.rect, {
      x: 0.5,
      y: 3.8,
      w: 9 * (overview.completion_rate / 100),
      h: 0.2,
      fill: { color: "3B82F6" }
    })

    slide.addText(`Completed: ${overview.completed_responses}`, { x: 0.5, y: 4.2, fontSize: 10 })
    slide.addText(`Started: ${overview.total_responses}`, { x: 3.5, y: 4.2, fontSize: 10 })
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
  const titleSlide = pptx.addSlide({ masterName: "MASTER_SLIDE" })
  titleSlide.addText("Question Analysis", {
    x: 0, y: 2.5, w: "100%", align: "center", fontSize: 32, bold: true
  })

  questions.forEach((q) => {
    const slide = pptx.addSlide({ masterName: "MASTER_SLIDE" })

    // Card background
    slide.addShape(pptx.ShapeType.rect, {
      x: 0.25, y: 0.25, w: 9.5, h: 5.0,
      fill: { color: "FFFFFF" },
      line: { color: "E5E7EB", width: 1 }
    })

    // Question Text
    slide.addText(`Q${q.order_index + 1}: ${q.question_text}`, {
      x: 0.5, y: 0.5, w: 8.5,
      fontSize: 16, bold: true
    })

    // Badges
    const questionType = q.question_type.replace(/_/g, " ")
    const responsesText = `${q.responses_count} responses`
    slide.addText(
      [
        { text: questionType, options: { backgroundColor: "F3F4F6", color: "334155" } },
        { text: " ", options: {} },
        { text: responsesText, options: { backgroundColor: "E5E7EB", color: "334155" } },
      ],
      { x: 0.5, y: 1.2, w: 8.5, fontSize: 8, }
    )

    if (q.responses_count === 0) {
      slide.addText("No responses for this question.", { x: 0.5, y: 2.0, fontSize: 12, color: "666666" })
      return
    }

    const isQualitative = QUALITATIVE_QUESTION_TYPES.includes(q.question_type)

    if (isQualitative) {
      if (q.individual_responses && q.individual_responses.length > 0) {
        slide.addText("Individual Responses", { x: 5.5, y: 1.8, w: 4, fontSize: 12, bold: true })
        const tableBody = q.individual_responses.map(res => [res.answer || "No response"])
        slide.addTable(tableBody, {
          x: 5.5, y: 2.1, w: 4.0,
          colW: [4],
          border: { type: "solid", pt: 1, color: "E5E7EB" },
          autoPage: true,
          rowH: 0.3,
          fontSize: 9,
        })
      }
    } else {
      if (q.answer_data && q.answer_data.length > 0) {
        // Bar Chart
        slide.addText("Response Distribution", { x: 0.5, y: 1.8, w: 4.5, fontSize: 12, bold: true })
        const chartData = q.answer_data.map(ans => ({
          name: ans.answer || "",
          value: ans.count || 0,
        }))
        slide.addChart(pptx.ChartType.bar, chartData, {
          x: 0.5, y: 2.1, w: 4.5, h: 3.0,
          barDir: 'bar',
          showLegend: false,
          showValue: true,
          valueFontSize: 10,
          catAxisLabelFontSize: 10,
        })

        // Breakdown Table
        slide.addText("Response Breakdown", { x: 5.5, y: 1.8, w: 4, fontSize: 12, bold: true })
        const tableBody = q.answer_data.map(ans => [ans.answer || "", ans.count, `${ans.percentage}%`])
        slide.addTable([["Answer", "Count", "%"], ...tableBody], {
          x: 5.5, y: 2.1, w: 4.0,
          colW: [2.5, 0.7, 0.8],
          border: { type: "solid", pt: 1, color: "E5E7EB" },
          autoPage: true,
          rowH: 0.3,
          fontSize: 9,
        })
      }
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
  doc.text(overview?.project_name || "Survey Report", 105, 20, { align: "center" })
  doc.setFontSize(12)
  doc.text("Survey Results & Analytics", 105, 30, { align: "center" })

  if (overview) {
    // Summary Cards
    const cardData = [
      { title: "Total Responses", value: (overview.total_responses ?? 0).toString(), color: [59, 130, 246] },
      { title: "Completion Rate", value: `${Math.round(overview.completion_rate || 0)}%`, color: [239, 68, 68] },
      { title: "Questions", value: (overview.total_questions ?? 0).toString(), color: [249, 115, 22] },
      {
        title: "Status",
        value: (overview.status ?? "").charAt(0).toUpperCase() + (overview.status ?? "").slice(1),
        color: [34, 197, 94]
      },
    ]

    const cardWidth = 45
    const cardHeight = 20
    const startX = 14
    let currentX = startX

    cardData.forEach(card => {
      doc.setDrawColor(card.color[0], card.color[1], card.color[2])
      doc.setLineWidth(1.5)
      doc.line(currentX, 45, currentX, 45 + cardHeight) // Vertical colored line

      doc.setDrawColor(229, 231, 235) // border color
      doc.setLineWidth(0.5)
      doc.rect(currentX, 45, cardWidth, cardHeight) // Card border

      doc.setFontSize(10)
      doc.setTextColor(100)
      doc.text(card.title, currentX + 5, 52)
      doc.setFontSize(16)
      doc.setTextColor(card.color[0], card.color[1], card.color[2])
      doc.text(card.value, currentX + 5, 60)
      currentX += cardWidth + 5
    })
    doc.setTextColor(0) // Reset text color

    // Response Progress Section
    const progressY = 80
    doc.setFontSize(14)
    doc.text("Response Progress", startX, progressY)
    doc.setFontSize(10)
    doc.text("Survey completion overview", startX, progressY + 5)

    const progressBarWidth = 182
    const completionText = `Completion Rate: ${Math.round(overview.completion_rate || 0)}%`
    doc.text(completionText, startX, progressY + 15)

    doc.setFillColor(229, 231, 235) // bg-secondary
    doc.rect(startX, progressY + 18, progressBarWidth, 4, "F")
    doc.setFillColor(59, 130, 246) // bg-primary
    doc.rect(startX, progressY + 18, progressBarWidth * (overview.completion_rate / 100), 4, "F")

    doc.text(`Completed: ${overview.completed_responses}`, startX, progressY + 28)
    doc.text(`Started: ${overview.total_responses}`, startX + 50, progressY + 28)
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
  doc.setFontSize(16)
  doc.text("Question Analysis", 14, 22)
  let y = 35
  const cardStartX = 14
  const cardWidth = 182

  questions.forEach((q) => {
    const questionText = `Q${q.order_index + 1}: ${q.question_text}`
    const questionType = q.question_type.replace(/_/g, " ")
    const responsesText = `${q.responses_count} responses`

    const questionTextLines = doc.splitTextToSize(questionText, cardWidth - 10)
    const cardHeight = 25 + (questionTextLines.length * 5) + (q.responses_count > 0 ? 50 : 10) // Estimate height

    if (y + cardHeight > 280) {
      doc.addPage()
      y = 22
    }

    // Card border
    doc.setDrawColor(229, 231, 235)
    doc.setLineWidth(0.5)
    doc.rect(cardStartX, y, cardWidth, cardHeight, "S")

    let contentY = y + 8

    // Question Text
    doc.setFontSize(12)
    doc.setTextColor(0)
    doc.text(questionTextLines, cardStartX + 5, contentY)
    contentY += questionTextLines.length * 5 + 2

    // Badges (Question Type & Responses)
    doc.setFontSize(8)
    doc.setTextColor(51, 65, 85) // text-foreground
    doc.setFillColor(243, 244, 246) // bg-accent
    const typeWidth = doc.getTextWidth(questionType) + 4
    doc.rect(cardStartX + 5, contentY, typeWidth, 5, "F")
    doc.text(questionType, cardStartX + 7, contentY + 3.5)

    doc.setFillColor(229, 231, 235) // bg-secondary
    const respWidth = doc.getTextWidth(responsesText) + 4
    doc.rect(cardStartX + 10 + typeWidth, contentY, respWidth, 5, "F")
    doc.text(responsesText, cardStartX + 12 + typeWidth, contentY + 3.5)
    contentY += 10

    if (q.responses_count === 0) {
      doc.setFontSize(10)
      doc.setTextColor(100)
      doc.text("(No responses for this question)", cardStartX + 5, contentY)
      y += cardHeight + 10
      return
    }

    const isQualitative = QUALITATIVE_QUESTION_TYPES.includes(q.question_type)

    if (isQualitative) {
      if (q.individual_responses && q.individual_responses.length > 0) {
        const tableBody = q.individual_responses.map(res => [res.answer || "No response"])
        autoTable(doc, {
          startY: contentY,
          head: [["Response"]],
          body: tableBody,
          theme: "grid",
          margin: { left: cardStartX + 5 },
          tableWidth: cardWidth - 10,
          styles: { fontSize: 9, cellPadding: 2 },
          headStyles: { fillColor: [243, 244, 246], textColor: 0, fontStyle: 'bold' },
        })
        const finalY = (doc as any).lastAutoTable.finalY
        doc.setDrawColor(229, 231, 235)
        doc.setLineWidth(0.5)
        doc.rect(cardStartX, y, cardWidth, finalY - y + 10, "S") // Redraw card with correct height
        y = finalY + 20
      }
    } else {
      if (q.answer_data && q.answer_data.length > 0) {
        const tableBody = q.answer_data.map(ans => [ans.answer || "", ans.count, `${ans.percentage}%`])
        autoTable(doc, {
          startY: contentY,
          head: [["Answer", "Count", "Percentage"]],
          body: tableBody,
          theme: "grid",
          margin: { left: cardStartX + 5 },
          tableWidth: cardWidth - 10,
          styles: { fontSize: 9, cellPadding: 2 },
          headStyles: { fillColor: [243, 244, 246], textColor: 0, fontStyle: 'bold' },
        })
        const finalY = (doc as any).lastAutoTable.finalY
        doc.setDrawColor(229, 231, 235)
        doc.setLineWidth(0.5)
        doc.rect(cardStartX, y, cardWidth, finalY - y + 10, "S") // Redraw card with correct height
        y = finalY + 20
      }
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
  let worksheet_data: any[] = [
    ["Question Analysis"]
  ]
  questions.forEach((q, i) => {
    worksheet_data.push([]) // Spacer
    worksheet_data.push([`Q${q.order_index + 1}: ${q.question_text}`])
    worksheet_data.push([`Type: ${q.question_type.replace(/_/g, " ")}`, `Responses: ${q.responses_count}`])
    worksheet_data.push([]) // Spacer for table

    const isQualitative = QUALITATIVE_QUESTION_TYPES.includes(q.question_type)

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
  surveyId: string,
  cookie: { name: string; value: string } | undefined
): Promise<string> {
  let browser;
  try {
    browser = await puppeteer.launch({
      headless: true,
      args: ["--no-sandbox", "--disable-setuid-sandbox"],
    });
    const page = await browser.newPage();

    if (cookie) {
      await page.setCookie(cookie);
    }

    const url = `${process.env.NEXT_PUBLIC_APP_URL}/surveys/${surveyId}/results`;
    await page.goto(url, { waitUntil: "networkidle0" });

    const scrapedData = await page.evaluate(() => {
      const overview: any = {};
      const overviewCards = document.querySelectorAll(".max-w-6xl .grid.grid-cols-1.md\\:grid-cols-4.gap-6 .card");
      overviewCards.forEach(card => {
        const title = (card.querySelector('.card-title') as HTMLElement)?.innerText;
        const value = (card.querySelector('.text-2xl') as HTMLElement)?.innerText;
        if (title) {
          overview[title.replace(/\s/g, '')] = value;
        }
      });
       const progressElement = document.querySelector('.max-w-6xl .flex.justify-between.text-sm span:last-child');
        if (progressElement) {
            overview['CompletionRate'] = (progressElement as HTMLElement).innerText;
        }

      const questions: any[] = [];
      document.querySelectorAll('.max-w-6xl .space-y-6 .card').forEach(card => {
        const questionTitle = (card.querySelector('.card-title.text-lg') as HTMLElement)?.innerText;
        if (questionTitle) {
          const question = {
            title: questionTitle,
            type: (card.querySelector('.badge.variant-outline') as HTMLElement)?.innerText,
            responses: (card.querySelector('.badge.variant-secondary') as HTMLElement)?.innerText,
            data: [] as any[],
          };

          card.querySelectorAll('.grid.grid-cols-1.lg\\:grid-cols-2 .space-y-3 .flex.items-center.justify-between').forEach(row => {
            const answer = (row.querySelector('.text-sm.truncate') as HTMLElement)?.innerText;
            const count = (row.querySelector('.font-medium') as HTMLElement)?.innerText;
            const percentage = (row.querySelector('.badge.variant-outline') as HTMLElement)?.innerText;
            question.data.push({ answer, count, percentage });
          });

          if(question.data.length === 0){
             card.querySelectorAll('.space-y-3.max-h-96 .p-3.bg-muted\\/50.rounded-lg').forEach(row => {
                const response = (row.querySelector('p') as HTMLElement)?.innerText || (row.querySelector('img') as HTMLImageElement)?.src;
                question.data.push({ response });
             });
          }


          questions.push(question);
        }
      });

      return { overview, questions };
    });

    const workbook = XLSX.utils.book_new();

    // Overview Sheet
    const overview_ws_data = [
      ["Survey Report"],
      [],
      ["Overview"],
      ["Total Responses", scrapedData.overview.TotalResponses],
      ["Completion Rate", scrapedData.overview.CompletionRate],
      ["Questions", scrapedData.overview.Questions],
    ];
    const overview_ws = XLSX.utils.aoa_to_sheet(overview_ws_data);
    XLSX.utils.book_append_sheet(workbook, overview_ws, "Overview");

    // Question Analysis Sheet
    const question_ws_data: any[][] = [
      ["Question Analysis"],
      [],
    ];

    scrapedData.questions.forEach(q => {
      question_ws_data.push([q.title]);
      question_ws_data.push([`Type: ${q.type}`, `Responses: ${q.responses}`]);
      if (q.data.length > 0) {
        if(q.data[0].response){
            question_ws_data.push(["Response"]);
            q.data.forEach((d: any) => question_ws_data.push([d.response]));
        } else {
            question_ws_data.push(["Answer", "Count", "Percentage"]);
            q.data.forEach((d: any) => question_ws_data.push([d.answer, d.count, d.percentage]));
        }
      }
      question_ws_data.push([]);
    });

    const question_ws = XLSX.utils.aoa_to_sheet(question_ws_data);
    XLSX.utils.book_append_sheet(workbook, question_ws, "Question Analysis");

    return XLSX.write(workbook, { bookType: "xlsx", type: "base64" });

  } catch (error) {
    console.error("Error generating Excel report with Puppeteer:", error);
    throw new Error(
      `Failed to generate Excel report: ${
        error instanceof Error ? error.message : "Unknown error"
      }`
    );
  } finally {
    if (browser) {
      await browser.close();
    }
  }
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

    // Always fetch study_overview and question_analysis for the new report format
    const requiredSections = ["study_overview", "question_analysis"]
    const requestedSections = sections.filter(s => !requiredSections.includes(s))
    const sectionsToFetch = [...new Set([...requiredSections, ...requestedSections])]

    const reportData: ReportData = await getCustomReportData(supabase, surveyId, sectionsToFetch)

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
        const cookieStore = cookies()
        const authCookie = cookieStore
          .getAll()
          .find((c) => c.name.startsWith("sb-") && c.name.endsWith("-auth-token"))
        fileContent = await createExcel(surveyId, authCookie)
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