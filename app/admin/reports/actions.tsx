"use server"

import { createClient } from "@/lib/supabase/server"
import { createServiceRoleClient } from "@/lib/supabase/server"
import { logUserAction } from "@/lib/server/audit-log"
import { sectionTitleMap } from "@/lib/utils"
import * as XLSX from "xlsx"
import pptxgen from "pptxgenjs"
import { createPdf } from "./lib/pdf-generator"

// Helper to decode Base64
const fromBase64 = (str: string) => {
  if (typeof Buffer !== "undefined") {
    return Buffer.from(str, "base64")
  } else {
    return Uint8Array.from(atob(str), (c) => c.charCodeAt(0))
  }
}

export async function getReportDataForEditing(surveyId: string, sections: string[]) {
  const supabase = createClient()
  if (!supabase) return { data: null, error: "Supabase client not initialized" }

  const { data, error } = await supabase.rpc("get_custom_report_data", {
    p_survey_id: surveyId,
    p_sections: sections,
  })

  if (error) {
    console.error("Error in getReportDataForEditing:", error)
    return { data: null, error: error.message }
  }

  return { data, error: null }
}

export async function getReportLogos(surveyId: string) {
  const supabase = createClient()
  if (!supabase) return { data: null, error: "Supabase client not initialized" }

  const { data: survey, error } = await supabase
    .from("surveys")
    .select("settings")
    .eq("id", surveyId)
    .single()

  if (error) {
    return { data: null, error: error.message }
  }

  const settings = survey.settings || {}
  const companyLogo = settings.company_logo_url
  const agencyLogo = settings.agency_logo_url

  return {
    data: {
      companyLogo,
      agencyLogo,
    },
    error: null,
  }
}

export async function uploadReportLogo(
  surveyId: string,
  logoType: "company" | "agency" | "left" | "right",
  formData: FormData
) {
  const supabase = createClient()
  if (!supabase) return { data: null, error: "Supabase client not initialized" }

  const file = formData.get("file") as File
  if (!file) {
    return { data: null, error: "No file provided" }
  }

  const fileExt = file.name.split(".").pop()
  const fileName = `${surveyId}-${logoType}-${Math.random()}.${fileExt}`
  const filePath = `logos/${fileName}`

  const { data: uploadData, error: uploadError } = await supabase.storage
    .from("report-attachments")
    .upload(filePath, file)

  if (uploadError) {
    return { data: null, error: uploadError.message }
  }

  const { data: urlData } = supabase.storage
    .from("report-attachments")
    .getPublicUrl(filePath)

  const publicUrl = urlData.publicUrl

  // Map position-based types to consistent setting keys
  const settingKey = (logoType === 'left' || logoType === 'company')
    ? 'company_logo_url'
    : 'agency_logo_url';

  const { data: survey, error: fetchError } = await supabase
    .from("surveys")
    .select("settings")
    .eq("id", surveyId)
    .single()

  if (fetchError) {
    return { data: null, error: fetchError.message }
  }

  const newSettings = {
    ...(survey.settings || {}),
    [settingKey]: publicUrl,
  }

  const { error: updateError } = await supabase
    .from("surveys")
    .update({ settings: newSettings })
    .eq("id", surveyId)

  if (updateError) {
    return { data: null, error: updateError.message }
  }

  return {
    data: {
      fullPath: publicUrl,
    },
    error: null,
  }
}

export async function deleteReportLogo(
  surveyId: string,
  logoType: "company" | "agency" | "left" | "right"
) {
  const supabase = createClient()
  if (!supabase) return { data: null, error: "Supabase client not initialized" }

  const { data: survey, error: fetchError } = await supabase
    .from("surveys")
    .select("settings")
    .eq("id", surveyId)
    .single()

  if (fetchError) {
    return { data: null, error: fetchError.message }
  }

  const settingKey = (logoType === 'left' || logoType === 'company')
    ? 'company_logo_url'
    : 'agency_logo_url';

  const logoUrl = survey.settings?.[settingKey]

  if (logoUrl && typeof logoUrl === 'string') {
    // Attempt to extract file path from URL to delete from storage
    try {
      // Supabase public URLs typically look like: .../storage/v1/object/public/bucket-name/path/to/file
      const searchString = "/report-attachments/"
      const index = logoUrl.indexOf(searchString)
      if (index !== -1) {
        const filePath = logoUrl.substring(index + searchString.length).split('?')[0]
        if (filePath) {
          await supabase.storage.from("report-attachments").remove([filePath])
        }
      }
    } catch (e) {
      console.warn("Failed to delete logo from storage:", e)
    }
  }

  const newSettings = { ...(survey.settings || {}) }
  delete newSettings[settingKey]

  const { error: updateError } = await supabase
    .from("surveys")
    .update({ settings: newSettings })
    .eq("id", surveyId)

  if (updateError) {
    return { data: null, error: updateError.message }
  }

  return { success: true, error: null }
}

async function createExcel(data: any, fileName: string): Promise<Buffer> {
  const wb = XLSX.utils.book_new()

  // Loop through sections in the data
  for (const [sectionKey, sectionData] of Object.entries(data)) {
    if (sectionKey === "question_analysis" && Array.isArray(sectionData)) {
      const rows = sectionData.map((q: any) => ({
        Question: q.question_text,
        Type: q.question_type,
        Responses: q.responses_count,
        "Top Answer": q.answer_data?.[0]?.answer || "N/A",
        "Top Answer %": q.answer_data?.[0]?.percentage || 0,
      }))
      const ws = XLSX.utils.json_to_sheet(rows)
      XLSX.utils.book_append_sheet(wb, ws, "Analysis")
    } else if (sectionKey === "study_overview") {
      const ws = XLSX.utils.json_to_sheet([sectionData])
      XLSX.utils.book_append_sheet(wb, ws, "Overview")
    }
  }

  const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" })
  return buf
}

async function createPptx(data: any, title: string): Promise<Buffer> {
  const pres = new pptxgen()
  pres.layout = "LAYOUT_16x9"

  // Title Slide
  const slide = pres.addSlide()
  slide.addText(title, {
    x: 1,
    y: 2,
    w: 8,
    h: 1,
    fontSize: 36,
    bold: true,
    align: "center",
  })

  // Analysis Slides
  if (data.question_analysis && Array.isArray(data.question_analysis)) {
    data.question_analysis.forEach((q: any) => {
      const s = pres.addSlide()
      s.addText(q.question_text, { x: 0.5, y: 0.5, w: 9, h: 0.8, fontSize: 18, bold: true })

      if (q.answer_data && q.answer_data.length > 0) {
        const rows = [["Answer", "Count", "Percentage"]]
        q.answer_data.slice(0, 10).forEach((a: any) => {
          rows.push([a.answer, a.count.toString(), `${a.percentage}%`])
        })
        s.addTable(rows, { x: 0.5, y: 1.5, w: 9, colW: [6, 1.5, 1.5] })
      } else if (q.individual_responses && q.individual_responses.length > 0) {
        const text = q.individual_responses
          .slice(0, 5)
          .map((r: any) => `- ${r.answer}`)
          .join("\n")
        s.addText(text, { x: 0.5, y: 1.5, w: 9, h: 3, fontSize: 12 })
      }
    })
  }

  const buf = await pres.write({ outputType: "nodebuffer" }) as Buffer
  return buf
}

export async function generateCustomReport(
  surveyId: string,
  sections: string[],
  format: "pdf" | "pptx" | "excel",
  editableContent: Record<string, string> = {},
  companyLogoUrl?: string,
  agencyLogoUrl?: string
) {
  const supabase = createClient()
  if (!supabase) return { success: false, error: "Supabase client not initialized", fileContent: null, fileName: null, mimeType: null }

  try {
    const { data: survey, error: surveyError } = await supabase
      .from("surveys")
      .select("title")
      .eq("id", surveyId)
      .single()

    if (surveyError) throw surveyError

    const { data: rawReportData, error: dataError } = await getReportDataForEditing(surveyId, sections)
    if (dataError) throw new Error(dataError)

    // Filter out 'background' and 'objectives' from study_overview
    const reportData = { ...rawReportData };
    if (reportData.study_overview) {
      const { background, objectives, ...rest } = reportData.study_overview;
      reportData.study_overview = rest;
    }

    let fileContent: Buffer | Uint8Array
    let fileName = `${survey.title.replace(/\s+/g, "_")}_Report`
    let mimeType = ""

    if (format === "pdf") {
      fileContent = await createPdf(
        reportData,
        sections,
        editableContent,
        survey.title,
        companyLogoUrl,
        agencyLogoUrl
      )
      fileName += ".pdf"
      mimeType = "application/pdf"
    } else if (format === "pptx") {
      fileContent = await createPptx(reportData, survey.title)
      fileName += ".pptx"
      mimeType = "application/vnd.openxmlformats-officedocument.presentationml.presentation"
    } else {
      fileContent = await createExcel(reportData, fileName)
      fileName += ".xlsx"
      mimeType = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    }

    const base64Content = Buffer.from(fileContent).toString("base64")

    await logUserAction("generate_report", {
      surveyId,
      format,
      sections,
    })

    return {
      success: true,
      fileContent: base64Content,
      fileName,
      mimeType,
      error: null,
    }
  } catch (err: any) {
    console.error("Error in generateCustomReport:", err)
    return { success: false, error: err.message, fileContent: null, fileName: null, mimeType: null }
  }
}

export async function shareReport(
  surveyId: string,
  sections: string[],
  format: "pdf" | "pptx" | "excel",
  editableContent: Record<string, string>,
  recipients: string[],
  reportTitle: string
) {
  const supabase = createServiceRoleClient()
  if (!supabase) return { success: false, error: "Supabase service client not initialized" }

  try {
    // Fetch logos to include in the shared report
    const { data: logos } = await getReportLogos(surveyId)

    const result = await generateCustomReport(
      surveyId,
      sections,
      format,
      editableContent,
      logos?.companyLogo,
      logos?.agencyLogo
    )

    if (!result.success || !result.fileContent) {
      throw new Error(result.error || "Failed to generate report")
    }

    const fileBuffer = fromBase64(result.fileContent)
    const fileName = `shared/${Date.now()}-${result.fileName}`

    const { error: uploadError } = await supabase.storage
      .from("report-attachments")
      .upload(fileName, fileBuffer, {
        contentType: result.mimeType!,
        upsert: true,
      })

    if (uploadError) throw uploadError

    const { data: signedUrlData, error: signedUrlError } = await supabase.storage
      .from("report-attachments")
      .createSignedUrl(fileName, 604800) // 1 week

    if (signedUrlError) throw signedUrlError

    const { error: invokeError } = await supabase.functions.invoke("send-report", {
      body: {
        reportTitle,
        fileUrl: signedUrlData.signedUrl,
        recipients,
      },
    })

    if (invokeError) throw invokeError

    await logUserAction("share_report", {
      surveyId,
      recipients,
    })

    return { success: true, error: null }
  } catch (err: any) {
    console.error("Error in shareReport:", err)
    return { success: false, error: err.message }
  }
}
