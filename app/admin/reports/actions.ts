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
  // 1. Fetch basic survey and company info
  const { data: survey, error: surveyError } = await supabase
    .from("surveys")
    .select("title")
    .eq("id", surveyId)
    .single();
  if (surveyError) throw new Error(`Failed to fetch survey data: ${surveyError.message}`);

  const { data: company, error: companyError } = await supabase
    .from("companies")
    .select("name")
    .eq("id", companyId)
    .single();
  if (companyError) throw new Error(`Failed to fetch company data: ${companyError.message}`);

  // 2. Fetch analytics data from the new SQL function
  const { data: analyticsData, error: analyticsError } = await supabase.rpc(
    "get_survey_analytics",
    { p_survey_id: surveyId }
  );
  if (analyticsError) throw new Error(`Failed to fetch survey analytics: ${analyticsError.message}`);
  if (!analyticsData) throw new Error("No analytics data returned.");

  // The SQL function now returns everything needed, except basic survey/company info
  return { survey, company, analyticsData };
}

async function createReportRecord(supabase: any, surveyId: string, companyId: string, reportType: "PDF" | "PPTX" | "Excel") {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("User not authenticated.");

  const { error } = await supabase.from("reports").insert({
    report_type: reportType,
    company_id: companyId,
    survey_id: surveyId,
    generated_by: user.id,
    status: 'completed',
  });

  if (error) {
    // Log the error but don't block the report generation
    console.error("Failed to create report record:", error);
  }
}

export async function generatePdfReport(reportConfig: { survey_id: string, company_id: string }) {
  const supabase = createClient();
  const { survey, company, analyticsData } = await getReportData(supabase, reportConfig.survey_id, reportConfig.company_id);

  if (!analyticsData || analyticsData.total_responses === 0) {
      const doc = new jsPDF();
      doc.text("No response data available for this survey.", 14, 15);
      return doc.output("blob");
  }

  const doc = new jsPDF();
  let y = 15;

  const addPageIfNeeded = (yPos: number) => {
    if (yPos > 270) {
      doc.addPage();
      return 15;
    }
    return yPos;
  };

  // Title page
  doc.setFontSize(22);
  doc.text(survey.title, 105, y, { align: "center" });
  y += 10;
  doc.setFontSize(16);
  doc.text(`Report for: ${company.name}`, 105, y, { align: "center" });
  y += 5;
  doc.setFontSize(12);
  doc.text(`Total Responses: ${analyticsData.total_responses}`, 105, y, { align: "center" });
  y += 20;

  // Respondent Profile
  if (analyticsData.respondent_profile) {
    y = addPageIfNeeded(y);
    doc.setFontSize(18);
    doc.text("Respondent Profile", 14, y);
    y += 10;

    for (const [demographic_type, data] of Object.entries(analyticsData.respondent_profile)) {
      y = addPageIfNeeded(y);
      doc.setFontSize(14);
      doc.text(demographic_type, 14, y);
      y += 6;

      const tableBody = (data as any[]).map(item => [item.answer, item.count, `${item.percentage}%`]);
      doc.autoTable({
        startY: y,
        head: [['Answer', 'Count', 'Percentage']],
        body: tableBody,
        theme: 'striped',
        headStyles: { fillColor: [22, 160, 133] },
      });
      y = (doc as any).lastAutoTable.finalY + 10;
    }
  }

  // Core Insights
  if (analyticsData.core_insights) {
    doc.addPage();
    y = 15;
    doc.setFontSize(18);
    doc.text("Core Insights", 14, y);
    y += 10;

    for (const [insight_type, questions] of Object.entries(analyticsData.core_insights)) {
      y = addPageIfNeeded(y);
      doc.setFontSize(16);
      doc.text(insight_type, 14, y, { maxWidth: 180 });
      y += 10;

      for (const question of (questions as any[])) {
        y = addPageIfNeeded(y);
        doc.setFontSize(12);
        doc.text(question.question, 14, y, { maxWidth: 180 });
        y += 6;

        const tableBody = question.answers.map((ans: any) => [ans.answer, ans.count, `${ans.percentage}%`]);
        doc.autoTable({
          startY: y,
          head: [['Answer', 'Count', 'Percentage']],
          body: tableBody,
          theme: 'striped',
        });
        y = (doc as any).lastAutoTable.finalY + 10;
      }
    }
  }

  await createReportRecord(supabase, reportConfig.survey_id, reportConfig.company_id, "PDF");
  return doc.output("blob");
}

export async function generatePptxReport(reportConfig: { survey_id: string, company_id: string }) {
  const supabase = createClient();
  const { survey, company, analyticsData } = await getReportData(supabase, reportConfig.survey_id, reportConfig.company_id);
  const pptx = new pptxgen();
  pptx.layout = "LAYOUT_WIDE";

  // Title Slide
  const titleSlide = pptx.addSlide();
  titleSlide.addText(survey.title, { x: 0.5, y: 2.0, fontSize: 32, bold: true, w: '90%', align: 'center' });
  titleSlide.addText(`Report for ${company.name}`, { x: 0.5, y: 2.8, fontSize: 20, w: '90%', align: 'center' });
  if (analyticsData) {
    titleSlide.addText(`Total Responses: ${analyticsData.total_responses}`, { x: 0.5, y: 3.3, fontSize: 14, w: '90%', align: 'center' });
  }

  if (!analyticsData || analyticsData.total_responses === 0) {
    const noDataSlide = pptx.addSlide();
    noDataSlide.addText("No response data available for this survey.", { x: 0.5, y: 2.5, fontSize: 18, w: '90%', align: 'center' });
    const blob = await pptx.write("blob");
    return blob;
  }

  // Respondent Profile
  if (analyticsData.respondent_profile) {
      const profileSlide = pptx.addSlide();
      profileSlide.addText("Respondent Profile", { x: 0.5, y: 0.3, fontSize: 24, bold: true, w: '90%' });

      const tableData = [];
      for (const [demographic_type, data] of Object.entries(analyticsData.respondent_profile)) {
          tableData.push([{ text: demographic_type, options: { bold: true, colspan: 3 } }]);
          tableData.push(['Answer', 'Count', 'Percentage']);
          (data as any[]).forEach(item => tableData.push([item.answer, item.count, `${item.percentage}%`]));
      }
      profileSlide.addTable(tableData, { x: 0.5, y: 1.0, w: 8.5, border: { type: 'solid', pt: 1 }, autoPage: true });
  }

  // Core Insights
  if (analyticsData.core_insights) {
    for (const [insight_type, questions] of Object.entries(analyticsData.core_insights)) {
      const insightTitleSlide = pptx.addSlide();
      insightTitleSlide.addText(insight_type, { x: 0.5, y: 2.5, fontSize: 36, bold: true, w: '90%', align: 'center' });

      for (const question of (questions as any[])) {
        const questionSlide = pptx.addSlide();
        questionSlide.addText(question.question, { x: 0.5, y: 0.3, fontSize: 18, bold: true, w: '90%' });

        const tableBody = question.answers.map((ans: any) => [ans.answer, ans.count, `${ans.percentage}%`]);
        questionSlide.addTable([['Answer', 'Count', 'Percentage'], ...tableBody], {
            x: 0.5, y: 1.0, w: 8.5,
            fontSize: 12,
            border: { type: 'solid', pt: 1 }
        });
      }
    }
  }

  await createReportRecord(supabase, reportConfig.survey_id, reportConfig.company_id, "PPTX");
  const blob = await pptx.write("blob");
  return blob;
}

export async function generateReport(reportConfig: any) {
  // This can be expanded to support other formats in the future.
  if (reportConfig.reportType === 'pptx') {
    return await generatePptxReport(reportConfig);
  }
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
    if (!user) throw new Error("User not authenticated.");

    const { data: profile } = await supabase.from("profiles").select("company_id").eq("id", user.id).single();
    if (!profile) throw new Error("Failed to retrieve user profile.");

    const { survey, company, analyticsData } = await getReportData(supabase, surveyId, profile.company_id);
    if (!analyticsData || analyticsData.total_responses === 0) {
      return { error: "No response data available for this survey." };
    }

    const workbook = XLSX.utils.book_new();

    // Summary Sheet
    const summary_ws_data: any[] = [
      ["Survey Title", survey.title],
      ["Company", company.name],
      ["Total Responses", analyticsData.total_responses],
      [],
    ];
    if (analyticsData.respondent_profile) {
      summary_ws_data.push(["Respondent Profile"]);
      for (const [key, values] of Object.entries(analyticsData.respondent_profile)) {
          summary_ws_data.push([key]);
          summary_ws_data.push(['Answer', 'Count', 'Percentage']);
          (values as any[]).forEach(v => summary_ws_data.push([v.answer, v.count, v.percentage]));
          summary_ws_data.push([]);
      }
    }
    const summary_ws = XLSX.utils.aoa_to_sheet(summary_ws_data);
    XLSX.utils.book_append_sheet(workbook, summary_ws, "Summary");

    // Core Insights Sheets
    if (analyticsData.core_insights) {
      for (const [key, questions] of Object.entries(analyticsData.core_insights)) {
          let insight_ws_data: any[] = [];
          (questions as any[]).forEach((q, i) => {
              if (i > 0) insight_ws_data.push([]);
              insight_ws_data.push([q.question]);
              insight_ws_data.push(['Answer', 'Count', 'Percentage']);
              q.answers.forEach((a: any) => insight_ws_data.push([a.answer, a.count, a.percentage]));
          });
          const insight_ws = XLSX.utils.aoa_to_sheet(insight_ws_data);
          const sheetName = key.replace(/[&/\\?*\[\]]/g, '').substring(0, 31);
          XLSX.utils.book_append_sheet(workbook, insight_ws, sheetName);
      }
    }

    await createReportRecord(supabase, surveyId, profile.company_id, "Excel");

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