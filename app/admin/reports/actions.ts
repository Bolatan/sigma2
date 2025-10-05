"use server"

import { cookies } from "next/headers"
import { createClient } from "@/lib/supabase/server"
import * as XLSX from "xlsx"

export async function generateExcelReport(surveyId: string) {
  if (!surveyId) {
    return { error: "Survey ID is required." }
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
    return { error: "Failed to fetch survey data." }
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
    return { error: "Failed to fetch response data." }
  }

  // 3. Process data into a worksheet format
  const reportData = [["Response ID", "Submission Date", ...questionHeaders]]

  responses.forEach((response) => {
    const row = [response.id, new Date(response.created_at).toLocaleString()]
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

  // 4. Create Workbook and Worksheet
  const ws = XLSX.utils.aoa_to_sheet(reportData)
  // Set column widths
  const colWidths = [{ wch: 30 }, { wch: 20 }, ...questionHeaders.map((h) => ({ wch: h.length > 20 ? h.length : 20 }))]
  ws["!cols"] = colWidths

  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, "Survey Responses")

  // 5. Generate file buffer and convert to Base64
  const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" })
  const base64 = buf.toString("base64")

  return {
    data: {
      fileName: `${survey.title.replace(/ /g, "_")}_Report.xlsx`,
      fileContent: base64,
    },
  }
}
