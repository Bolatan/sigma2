"use server"

import { cookies } from "next/headers"
import { createClient } from "@/lib/supabase/server"
import * as XLSX from "xlsx"
import pptxgen from "pptxgenjs"
import jsPDF from "jspdf"
import "jspdf-autotable"

async function getSurveyData(surveyId: string) {
  if (!surveyId) {
    throw new Error("Survey ID is required.")
  }

  const cookieStore = cookies()
  const supabase = createClient(cookieStore)

  // 1. Fetch Survey and Questions
  const { data: survey, error: surveyError } = await supabase
    .from("surveys")
    .select(
      `
      title,
      questions (
        id,
        question_text,
        question_type,
        order_index
      )
    `
    )
    .eq("id", surveyId)
    .single()

  if (surveyError) {
    console.error("Error fetching survey:", surveyError)
    throw new Error("Failed to fetch survey data.")
  }
  if (!survey) {
    throw new Error("Survey not found.")
  }

  // Sort questions by their order_index
  const sortedQuestions = survey.questions.sort((a, b) => a.order_index - b.order_index)
  const questionHeaders = sortedQuestions.map((q) => `${q.order_index + 1}. ${q.question_text}`)
  const questionIds = sortedQuestions.map((q) => q.id)

  // 2. Fetch Responses
  const { data: responses, error: responsesError } = await supabase
    .from("survey_responses")
    .select(
      `
      id,
      created_at,
      question_responses (
        question_id,
        answer_text,
        answer_data
      )
    `
    )
    .eq("survey_id", surveyId)

  if (responsesError) {
    console.error("Error fetching responses:", responsesError)
    throw new Error("Failed to fetch response data.")
  }
  if (!responses) {
    throw new Error("No responses found for this survey.")
  }

  // 3. Process data
  const reportData: (string | number | Date)[][] = []
  const headerRow = ["Response ID", "Submission Date", ...questionHeaders]
  reportData.push(headerRow)

  responses.forEach((response) => {
    const row: (string | number | Date)[] = [response.id, new Date(response.created_at).toLocaleString()]
    const responseMap = new Map(response.question_responses.map((qr) => [qr.question_id, qr]))

    questionIds.forEach((qId) => {
      const qr = responseMap.get(qId)
      let answer = ""
      if (qr) {
        answer = qr.answer_text || JSON.stringify(qr.answer_data) || ""
      }
      row.push(answer)
    })
    reportData.push(row)
  })

  return { survey, reportData, headerRow }
}

export async function generateExcelReport(surveyId: string) {
  try {
    const { survey, reportData, headerRow } = await getSurveyData(surveyId)

    const ws = XLSX.utils.aoa_to_sheet(reportData)
    const colWidths = [{ wch: 30 }, { wch: 20 }, ...headerRow.slice(2).map((h) => ({ wch: String(h).length > 20 ? String(h).length : 20 }))]
    ws["!cols"] = colWidths

    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, "Survey Responses")

    const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" })
    const base64 = buf.toString("base64")

    return {
      data: {
        fileName: `${survey.title.replace(/ /g, "_")}_Report.xlsx`,
        fileContent: base64,
      },
    }
  } catch (error: any) {
    return { error: error.message }
  }
}

export async function generatePptxReport(surveyId: string) {
  try {
    const { survey, reportData } = await getSurveyData(surveyId)
    const pres = new pptxgen()

    // Title Slide
    const titleSlide = pres.addSlide()
    titleSlide.addText(survey.title, { x: 1, y: 1, w: 8, h: 1.5, fontSize: 36, bold: true, align: "center" })
    titleSlide.addText("Survey Report", { x: 1, y: 2.5, w: 8, h: 1, fontSize: 24, align: "center" })
    titleSlide.addText(`Generated on: ${new Date().toLocaleDateString()}`, { x: 1, y: 4, w: 8, h: 1, fontSize: 18, align: "center" })

    // Data Slides
    const tableHeaders = reportData[0] as string[]
    const tableRows = reportData.slice(1)

    const slide = pres.addSlide()
    slide.addTable(tableRows.map(row => row.map(cell => String(cell))), {
      x: 0.5,
      y: 0.5,
      w: 9,
      h: 5,
      colW: [2, 2, ...Array(tableHeaders.length - 2).fill(4)],
      head: tableHeaders,
      border: { pt: 1, color: "000000" },
      autoPage: true,
    })

    const base64 = await pres.write("base64")
    return {
      data: {
        fileName: `${survey.title.replace(/ /g, "_")}_Report.pptx`,
        fileContent: base64,
      },
    }
  } catch (error: any) {
    return { error: error.message }
  }
}

export async function generatePdfReport(surveyId: string) {
  try {
    const { survey, reportData } = await getSurveyData(surveyId)
    const doc = new jsPDF()

    doc.setFontSize(18)
    doc.text(`${survey.title} - Survey Report`, 14, 22)
    doc.setFontSize(11)
    doc.setTextColor(100)
    doc.text(`Generated on: ${new Date().toLocaleDateString()}`, 14, 30)

    const tableHeaders = (reportData[0] as string[]).map(h => ({ header: h, dataKey: h }))
    const tableBody = reportData.slice(1).map(row => {
        const rowObject: { [key: string]: any } = {};
        (reportData[0] as string[]).forEach((header, index) => {
            rowObject[header] = row[index];
        });
        return rowObject;
    });

    (doc as any).autoTable({
      head: [reportData[0]],
      body: reportData.slice(1),
      startY: 35,
      theme: 'grid',
      headStyles: { fillColor: [22, 160, 133] },
      styles: { fontSize: 8, cellPadding: 2 },
      columnStyles: { 0: { cellWidth: 40 }, 1: { cellWidth: 30 } }
    })

    const pdfOutput = doc.output("datauristring")
    const base64 = pdfOutput.split(",")[1]

    return {
      data: {
        fileName: `${survey.title.replace(/ /g, "_")}_Report.pdf`,
        fileContent: base64,
      },
    }
  } catch (error: any) {
    return { error: error.message }
  }
}

export type ReportFormat = "xlsx" | "pptx" | "pdf"

export async function generateReport(surveyId: string, format: ReportFormat) {
  switch (format) {
    case "xlsx":
      return await generateExcelReport(surveyId)
    case "pptx":
      return await generatePptxReport(surveyId)
    case "pdf":
      return await generatePdfReport(surveyId)
    default:
      return { error: "Invalid report format." }
  }
}