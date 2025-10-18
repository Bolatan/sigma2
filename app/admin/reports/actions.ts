"use server"

import { createClient, createServiceRoleClient } from "@/lib/supabase/server"
import { logUserAction } from "@/lib/server/audit-log"
import pptxgen from "pptxgenjs"
import * as XLSX from "xlsx"
import { sectionTitleMap } from "@/lib/utils"
import { chromium } from "playwright-core"
const chromiumBrowser = require("@playwright/browser-chromium")
import { cookies } from "next/headers"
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


// #region --- NEW HTML to FILE CONVERSION ---

async function createPdfFromHtml(url: string): Promise<Buffer> {
  const browser = await chromium.launch({
    headless: true,
    executablePath: chromiumBrowser.executablePath()
  });
  const page = await browser.newPage();
  await page.goto(url, { waitUntil: 'networkidle0' });
  // Wait for recharts animations to finish
  await page.waitForTimeout(1000);
  const pdfBuffer = await page.pdf({
    format: 'A4',
    printBackground: true,
    margin: { top: '20px', right: '20px', bottom: '20px', left: '20px' }
  });
  await browser.close();
  return pdfBuffer;
}

async function createPptxFromHtml(url: string, surveyTitle: string): Promise<Blob> {
  const browser = await chromium.launch({
    headless: true,
    executablePath: chromiumBrowser.executablePath()
  });
  const page = await browser.newPage();
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(url, { waitUntil: 'networkidle0' });
  await page.waitForTimeout(1000); // Wait for animations

  const pptx = new pptxgen();
  pptx.layout = "LAYOUT_16x9";

  // --- Title Slide ---
  const titleSlide = pptx.addSlide();
  titleSlide.addText(surveyTitle, { x: 0.5, y: 2.5, w: '90%', align: 'center', fontSize: 32, bold: true });
  titleSlide.addText("Survey Results & Analytics", { x: 0.5, y: 3.2, w: '90%', align: 'center', fontSize: 18, color: '666666' });


  // --- Screenshot of the entire report body ---
  const reportBody = await page.$('#report-content');
  if (!reportBody) {
      throw new Error("Could not find report content element for screenshot.");
  }
  const overviewImageBuffer = await reportBody.screenshot({ type: 'png' });


  // --- Add overview screenshot to a slide ---
  const overviewSlide = pptx.addSlide();
  overviewSlide.addText("Complete Report Overview", { x: 0.5, y: 0.2, w: '90%', fontSize: 24, bold: true });
  overviewSlide.addImage({
      data: `data:image/png;base64,${overviewImageBuffer.toString('base64')}`,
      x: 0.5, y: 0.8, w: '90%', h: '80%',
  });


  // --- Add individual question slides ---
  const questionCards = await page.locator('.question-card').all();
  for (let i = 0; i < questionCards.length; i++) {
      const card = questionCards[i];
      const imageBuffer = await card.screenshot({ type: 'png' });
      const slide = pptx.addSlide();
      const questionTitleElement = await card.locator('.text-lg').elementHandle();
      const questionTitle = questionTitleElement ? await page.evaluate(el => el.textContent, questionTitleElement) : `Question ${i + 1}`;

      slide.addText(questionTitle || `Question ${i + 1}`, { x: 0.5, y: 0.2, w: '90%', fontSize: 18, bold: true });
      slide.addImage({
          data: `data:image/png;base64,${imageBuffer.toString('base64')}`,
          x: 1, y: 1, w: '80%', h: '80%',
      });
  }


  await browser.close();
  return pptx.write('blob');
}


// #endregion --- NEW HTML to FILE CONVERSION ---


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


async function createExcel(
  surveyId: string,
  cookie: { name: string; value: string } | undefined
): Promise<string> {
  let browser;
  try {
    browser = await chromium.launch({
      headless: true,
      executablePath: chromiumBrowser.executablePath()
    });
    const context = await browser.newContext();
    const page = await context.newPage();

    if (cookie) {
      await context.addCookies([cookie]);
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
    console.error("Error generating Excel report with Playwright:", error);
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
        const pptxBlob = await createPptxFromHtml(reportUrl, reportTitle);
        fileContent = Buffer.from(await pptxBlob.arrayBuffer());
        fileName = `${baseFileName}.pptx`
        mimeType = "application/vnd.openxmlformats-officedocument.presentationml.presentation"
        break
      case "pdf":
        fileContent = await createPdfFromHtml(reportUrl);
        fileName = `${baseFileName}.pdf`
        mimeType = "application/pdf"
        break
      case "excel":
        // Excel generation still uses the old data-driven method
        const reportData = await getCustomReportData(supabase, surveyId, sections);
        if (Object.keys(reportData).length === 0) {
            return { error: "No response data available for this Excel report." };
        }
        fileContent = await createExcel(reportData, sections)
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