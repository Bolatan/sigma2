"use server";

import { createClient } from "@/lib/supabase/server";
import jsPDF from "jspdf";
import "jspdf-autotable"; // Import the autotable plugin
import pptxgen from "pptxgenjs";
import * as XLSX from "xlsx";

// Extend jsPDF interface for autotable
declare module "jspdf" {
  interface jsPDF {
    autoTable: (options: any) => jsPDF;
  }
}

async function getReportData(supabase: any, surveyId: string, companyId: string) {
  // 1. Fetch Survey, Company, and Questions
  const { data: survey, error: surveyError } = await supabase
    .from("surveys")
    .select(`title, questions (id, question_text, order_index)`)
    .eq("id", surveyId)
    .single();

  if (surveyError) throw new Error(`Failed to fetch survey data: ${surveyError.message}`);

  const { data: company, error: companyError } = await supabase
    .from("companies")
    .select("name")
    .eq("id", companyId)
    .single();

  if (companyError) throw new Error(`Failed to fetch company data: ${companyError.message}`);

  // Sort questions and prepare headers
  const sortedQuestions = survey.questions.sort((a: any, b: any) => a.order_index - b.order_index);
  const questionHeaders = sortedQuestions.map((q: any) => q.question_text);
  const questionIds = sortedQuestions.map((q: any) => q.id);

  // 2. Fetch Responses
  const { data: responses, error: responsesError } = await supabase
    .from("survey_responses")
    .select(`id, created_at, question_responses (question_id, answer_text, answer_data)`)
    .eq("survey_id", surveyId);

  if (responsesError) throw new Error(`Failed to fetch responses: ${responsesError.message}`);

  // 3. Process data into a structured format
  const reportBody = responses.map((response: any) => {
    const responseMap = new Map(response.question_responses.map((qr: any) => [qr.question_id, qr]));
    const row = questionIds.map((qId: any) => {
      const qr = responseMap.get(qId);
      return qr ? qr.answer_text || JSON.stringify(qr.answer_data) || "" : "";
    });
    return row;
  });

  return { survey, company, questionHeaders, reportBody };
}

async function createReportRecord(supabase: any, config: any, reportType: "PDF" | "PPTX") {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("User not authenticated.");

  const { error } = await supabase.from("reports").insert({
    report_type: reportType,
    company_id: config.company_id,
    survey_id: config.survey_id,
    generated_by: user.id,
    editable_sections: config.editable_sections,
    status: 'completed', // Assuming direct download means completed
  });

  if (error) {
    // Log the error but don't block the report generation
    console.error("Failed to create report record:", error);
  }
}

export async function generatePdfReport(reportConfig: any) {
  const supabase = createClient();
  const { survey, company, questionHeaders, reportBody } = await getReportData(supabase, reportConfig.survey_id, reportConfig.company_id);

  const doc = new jsPDF();
  let y = 15;

  // Title
  doc.setFontSize(18);
  doc.text(survey.title, 14, y);
  y += 8;
  doc.setFontSize(12);
  doc.text(`Company: ${company.name}`, 14, y);
  y += 10;

  // Editable sections
  doc.setFontSize(14);
  for (const [key, value] of Object.entries(reportConfig.editable_sections)) {
    if (y > 260) { doc.addPage(); y = 15; }
    doc.text(key, 14, y);
    y += 6;
    doc.setFontSize(10);
    const splitText = doc.splitTextToSize(String(value), 180);
    doc.text(splitText, 14, y);
    y += (splitText.length * 5) + 8;
  }

  // Data table
  doc.addPage();
  doc.setFontSize(14);
  doc.text("Detailed Responses", 14, 15);
  doc.autoTable({
    startY: 20,
    head: [questionHeaders],
    body: reportBody,
    theme: 'striped',
    styles: { fontSize: 8 },
    headStyles: { fillColor: [22, 160, 133] },
  });

  await createReportRecord(supabase, reportConfig, "PDF");

  const pdfOutput = doc.output("blob");
  return pdfOutput;
}

export async function generatePptxReport(reportConfig: any) {
  const supabase = createClient();
  const { survey, company, questionHeaders, reportBody } = await getReportData(supabase, reportConfig.survey_id, reportConfig.company_id);

  const pptx = new pptxgen();

  // Title Slide
  const titleSlide = pptx.addSlide();
  titleSlide.addText(survey.title, { x: 0.5, y: 2.0, fontSize: 24, bold: true, w: '90%' });
  titleSlide.addText(`Report for ${company.name}`, { x: 0.5, y: 2.7, fontSize: 18, w: '90%' });

  // Editable Sections Slides
  for (const [key, value] of Object.entries(reportConfig.editable_sections)) {
    const slide = pptx.addSlide();
    slide.addText(key, { x: 0.5, y: 0.3, fontSize: 18, bold: true, w: '90%' });
    slide.addText(String(value), { x: 0.5, y: 1.0, fontSize: 12, w: '90%', h: 4 });
  }

  // Data Table Slide
  const tableSlide = pptx.addSlide();
  tableSlide.addText("Detailed Responses", { x: 0.5, y: 0.3, fontSize: 18, bold: true, w: '90%' });
  tableSlide.addTable([questionHeaders, ...reportBody], {
    x: 0.5, y: 0.8, w: 9.0,
    fontSize: 8,
    border: { type: 'solid', pt: 1 },
    autoPage: true, // This will create new slides if the table is too large
  });

  await createReportRecord(supabase, reportConfig, "PPTX");

  const pptxOutput = await pptx.write("blob");
  return pptxOutput;
}

export async function generateReport(reportConfig: any) {
  // For now, this will just generate a PDF report.
  // This can be expanded to support other formats in the future.
  return await generatePdfReport(reportConfig);
}

export async function generateExcelReport(surveyId: string): Promise<{
  fileContent?: string;
  fileName?: string;
  error?: string;
}> {
  try {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      throw new Error("User not authenticated.");
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("company_id")
      .eq("id", user.id)
      .single();

    if (profileError || !profile) {
      throw new Error("Failed to retrieve user profile or company ID.");
    }

    const reportConfig = {
      survey_id: surveyId,
      company_id: profile.company_id,
      editable_sections: {}
    };

    const { survey, questionHeaders, reportBody } = await getReportData(supabase, reportConfig.survey_id, reportConfig.company_id);

    const workbook = XLSX.utils.book_new();
    const worksheet = XLSX.utils.aoa_to_sheet([questionHeaders, ...reportBody]);
    XLSX.utils.book_append_sheet(workbook, worksheet, survey.title.substring(0, 31)); // Sheet names must be 31 chars or less

    await createReportRecord(supabase, reportConfig, "Excel");

    const excelOutput = XLSX.write(workbook, { bookType: 'xlsx', type: 'base64' });

    return {
      fileContent: excelOutput,
      fileName: `${survey.title.replace(/ /g, "_")}_Report.xlsx`,
    };
  } catch (error) {
    console.error("Error generating Excel report:", error);
    return { error: error instanceof Error ? error.message : "An unexpected error occurred." };
  }
}