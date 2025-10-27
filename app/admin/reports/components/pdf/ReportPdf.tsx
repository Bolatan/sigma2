"use client"
import React from 'react';
import { Page, Text, View, Document, StyleSheet, Image } from '@react-pdf/renderer';
import { htmlToText } from "html-to-text"
import he from 'he';

// #region --- TYPE DEFINITIONS ---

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
  chart_data?: {
    type: 'bar' | 'pie' | 'line'
    labels: string[]
    datasets: {
      label: string
      data: number[]
    }[]
  }
}

interface RawResponseData {
  respondent_id: string
  submitted_at: string
  responses: Record<string, any>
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
  question_analysis?: QuestionAnalysisData[]
  raw_responses?: RawResponseData[]
  [key: string]: any
}

interface EditableContent {
  [key:string]: string | undefined
}

// #endregion --- TYPE DEFINITIONS ---

const styles = StyleSheet.create({
  page: {
    fontFamily: "Helvetica",
    fontSize: 10,
    padding: 40,
    paddingTop: 60,
    paddingBottom: 60,
    backgroundColor: "#ffffff",
    position: 'relative',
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
  responseBlock: {
    backgroundColor: "#f7fafc",
    padding: 10,
    marginBottom: 10,
    borderRadius: 4,
    borderLeftColor: "#4299e1",
    borderLeftWidth: 3,
  },
  responseHeader: {
    fontSize: 11,
    fontWeight: "bold",
    marginBottom: 4,
    color: "#2d3748",
  },
  responseText: {
    fontSize: 9,
    color: "#4a5568",
    marginBottom: 2,
  },
  logoContainer: {
    position: 'absolute',
    top: 20,
    left: 30,
  },
  companyLogo: {
    width: 100,
    height: 40,
    objectFit: 'contain',
  },
  footerLogoContainer: {
    position: 'absolute',
    bottom: 20,
    right: 30,
  },
  agencyLogo: {
    width: 80,
    height: 30,
    objectFit: 'contain',
  },
  chartNote: {
    fontSize: 9,
    fontStyle: 'italic',
    color: '#718096',
    marginTop: 4,
  }
})

// Helper function to safely format response text
const formatResponseText = (text: any): string => {
  if (!text) return "N/A";

  let processedText: string;

  if (Array.isArray(text)) {
    // Handle array of strings (e.g., from multiple_choice)
    processedText = text.filter(item => typeof item === 'string').join(', ');
  } else {
    processedText = String(text);
  }

  try {
    // Decode HTML entities, remove tabs, then trim any resulting whitespace
    const decoded = he.decode(processedText);
    const sanitized = decoded.replace(/\t/g, "").trim();
    return sanitized || "N/A";
  } catch (error) {
    console.error("Error formatting response text:", error);
    // Fallback sanitation on the raw text if decoding fails
    const sanitized = processedText.replace(/\t/g, "").trim();
    return sanitized || "N/A";
  }
}

// Helper function to safely format question type
const formatQuestionType = (type: string | null | undefined): string => {
  if (!type) return "Unknown";
  try {
    return String(type).replace(/_/g, " ");
  } catch (error) {
    console.error("Error formatting question type:", error);
    return "Unknown";
  }
}

// Helper function to safely convert HTML to text
const safeHtmlToText = (html: string | null | undefined): string => {
  if (!html) return "N/A";
  try {
    return htmlToText(String(html)) || "N/A";
  } catch (error) {
    console.error("Error converting HTML to text:", error);
    return String(html) || "N/A";
  }
}

// Helper to strip query strings from URLs for @react-pdf/renderer compatibility
const stripQueryString = (url: string | undefined): string | undefined => {
  if (!url || typeof url !== 'string') return undefined;
  const stripped = url.split('?')[0].trim();
  return stripped.length > 0 ? stripped : undefined;
};

const ReportPdf = ({
  reportData = {},
  sections = [],
  editableContent,
  reportTitle,
  companyLogoUrl,
  agencyLogoUrl,
}: {
  reportData?: ReportData
  sections?: string[]
  editableContent: EditableContent
  reportTitle: string
  companyLogoUrl?: string
  agencyLogoUrl?: string
}) => {
  const finalCompanyLogoUrl = stripQueryString(companyLogoUrl);
  const finalAgencyLogoUrl = stripQueryString(agencyLogoUrl);

  // Null-safe access to study_overview
  const studyOverview = reportData?.study_overview

  // Defensively create a sanitized study_overview object to prevent crashes
  const sanitizedStudyOverview = {
    project_name: studyOverview?.project_name ?? "",
    background: studyOverview?.background ?? "",
    objectives: studyOverview?.objectives ?? "",
    methodology: studyOverview?.methodology ?? "",
    total_responses: Number(studyOverview?.total_responses ?? 0),
    company_name: studyOverview?.company_name ?? "",
    total_questions: Number(studyOverview?.total_questions ?? 0),
    completed_responses: Number(studyOverview?.completed_responses ?? 0),
    completion_rate: Number(studyOverview?.completion_rate ?? 0),
    status: studyOverview?.status ?? "",
  };

  return (
    <Document>
      <Page style={styles.page}>
        {/* Company Logo - Header */}
        {finalCompanyLogoUrl && typeof finalCompanyLogoUrl === 'string' && (
          <View style={styles.logoContainer} fixed>
            <Image src={finalCompanyLogoUrl} style={styles.companyLogo} />
          </View>
        )}

        {/* Agency Logo - Footer */}
        {finalAgencyLogoUrl && typeof finalAgencyLogoUrl === 'string' && (
          <View style={styles.footerLogoContainer} fixed>
            <Image src={finalAgencyLogoUrl} style={styles.agencyLogo} />
          </View>
        )}

        <Text style={styles.header}>{reportTitle || 'Report'}</Text>

        {/* Study Overview */}
        {studyOverview && sections.includes('study_overview') && (
          <View style={styles.section}>
            <Text style={styles.h1}>Study Overview</Text>
            <View style={styles.row}>
              <Text>
                <Text style={styles.label}>Project Name: </Text>
                {sanitizedStudyOverview.project_name}
              </Text>
              <Text>
                <Text style={styles.label}>Company: </Text>
                {sanitizedStudyOverview.company_name}
              </Text>
            </View>
            <View style={styles.row}>
              <Text>
                <Text style={styles.label}>Responses: </Text>
                {sanitizedStudyOverview.completed_responses} / {sanitizedStudyOverview.total_responses}
              </Text>
              <Text>
                <Text style={styles.label}>Completion: </Text>
                {sanitizedStudyOverview.completion_rate.toFixed(2)}%
              </Text>
            </View>
          </View>
        )}

      {/* Executive Summary */}
      {sections.includes("executive_summary") &&
        editableContent.executive_summary && (
          <View style={styles.section}>
            <Text style={styles.h1}>Executive Summary</Text>
            <Text style={styles.text}>
              {safeHtmlToText(editableContent.executive_summary)}
            </Text>
          </View>
        )}

      {/* Recommendations */}
      {sections.includes("recommendations") &&
        editableContent.recommendations && (
          <View style={styles.section}>
            <Text style={styles.h1}>Recommendations</Text>
            <Text style={styles.text}>
              {safeHtmlToText(editableContent.recommendations)}
            </Text>
          </View>
        )}

      {/* Question Analysis (UPDATED FOR NULL SAFETY) */}
      {reportData.question_analysis &&
        sections.includes("question_analysis") && (
          <View style={styles.section}>
            <Text style={styles.h1}>Question Analysis</Text>
            {reportData.question_analysis.filter(Boolean).map((q, qIndex) => {
              
                // CRITICAL CHECK: Ensure 'q' is a valid object before sanitation
                if (!q || typeof q !== 'object') {
                    return null; 
                }

              // Null-safe sanitization with numeric type enforcement
              const sanitizedQuestion = {
                id: q.id ?? `q-${qIndex}`,
                question_text: q.question_text ?? 'Question text not available',
                question_type: q.question_type ?? 'Unknown',
                responses_count: Number(q.responses_count ?? 0),
                // Ensure array data defaults to an empty array, not null
                answer_data: q.answer_data ?? [],
                individual_responses: q.individual_responses ?? [],
                chart_data: q.chart_data,
              };

              return (
                <View key={sanitizedQuestion.id} style={styles.questionBlock} break>
                  <Text style={styles.h2}>
                    {formatResponseText(sanitizedQuestion.question_text)}
                  </Text>
                  <Text style={styles.text}>
                    Type: {formatQuestionType(sanitizedQuestion.question_type)} | Responses:{" "}
                    {sanitizedQuestion.responses_count}
                  </Text>

                  {/* The logic for rendering answer data (e.g., tables, charts) would go here. */}
                  {/* Ensure any external components used here are also null-safe! */}
                </View>
              );
            })}
          </View>
        )}
    </Page>

    {/* Raw Responses - New Pages */}
    {reportData.raw_responses &&
      sections.includes("raw_responses") &&
      reportData.raw_responses.filter(Boolean).map((response, idx) => (
        <Page key={`response-${idx}`} style={styles.page}>
          {/* Company Logo - Header */}
          {finalCompanyLogoUrl && typeof finalCompanyLogoUrl === 'string' && (
            <View style={styles.logoContainer} fixed>
              <Image src={finalCompanyLogoUrl} style={styles.companyLogo} />
            </View>
          )}

          {/* Agency Logo - Footer */}
          {finalAgencyLogoUrl && typeof finalAgencyLogoUrl === 'string' && (
            <View style={styles.footerLogoContainer} fixed>
              <Image src={finalAgencyLogoUrl} style={styles.agencyLogo} />
            </View>
          )}

          <Text style={styles.h1}>
            Raw Response {idx + 1} of {reportData.raw_responses?.length ?? 0}
          </Text>

          <View style={styles.responseBlock}>
            <Text style={styles.responseHeader}>
              Respondent: {response.respondent_id || "Unknown"}
            </Text>
            <Text style={styles.responseText}>
              Submitted: {response.submitted_at || "N/A"}
            </Text>
          </View>

          <Text style={styles.h2}>Responses:</Text>
          {Object.entries(response.responses || {}).map(([key, value], entryIdx) => (
            <View key={entryIdx} style={styles.section}>
              <Text style={styles.label}>{formatResponseText(key)}:</Text>
              <Text style={styles.text}>
                {typeof value === 'object' 
                  ? JSON.stringify(value, null, 2) 
                  : formatResponseText(String(value))}
              </Text>
            </View>
          ))}
        </Page>
      ))}
  </Document>
  );
}

export default ReportPdf;
