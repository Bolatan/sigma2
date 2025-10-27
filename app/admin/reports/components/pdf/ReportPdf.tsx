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
  if (!url) return undefined;
  return url.split('?')[0];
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
  // from missing or malformed properties, which can happen with third-party renderers.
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
        {finalCompanyLogoUrl && (
          <View style={styles.logoContainer} fixed>
            <Image src={finalCompanyLogoUrl} style={styles.companyLogo} />
          </View>
        )}

        {/* Agency Logo - Footer */}
        {finalAgencyLogoUrl && (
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

      {/* Question Analysis */}
      {reportData.question_analysis &&
        sections.includes("question_analysis") && (
          <View style={styles.section}>
            <Text style={styles.h1}>Question Analysis</Text>
            {reportData.question_analysis.filter(Boolean).map((q, qIndex) => {
              // Fully null-safe sanitization with numeric type enforcement
              const sanitizedQuestion = {
                id: q?.id ?? qIndex,
                question_text: q?.question_text ?? 'Question text not available',
                question_type: q?.question_type ?? 'Unknown',
                responses_count: Number(q?.responses_count ?? 0),
                answer_data: q?.answer_data ?? [],
                individual_responses: q?.individual_responses ?? [],
                chart_data: q?.chart_data,
              };

              try {
                return (
                  <View key={sanitizedQuestion.id} style={styles.questionBlock}>
                    <Text style={styles.h2}>
                      {formatResponseText(sanitizedQuestion.question_text)}
                    </Text>
                    <Text style={styles.text}>
                      Type: {formatQuestionType(sanitizedQuestion.question_type)} | Responses:{" "}
                      {sanitizedQuestion.responses_count}
                    </Text>

                    {/* Quantitative Data */}
                    {sanitizedQuestion.answer_data && sanitizedQuestion.answer_data.length > 0 && (
                      <>
                        {sanitizedQuestion.answer_data.filter(Boolean).map((a, index) => {
                          const sanitizedAnswer = {
                            answer: a?.answer ?? '',
                            count: Number(a?.count ?? 0),
                            percentage: Number(a?.percentage ?? 0),
                          };
                          return (
                            <View key={index} style={styles.answerRow}>
                              <Text>{formatResponseText(sanitizedAnswer.answer)}</Text>
                              <Text>
                                {sanitizedAnswer.count} ({sanitizedAnswer.percentage.toFixed(1)}%)
                              </Text>
                            </View>
                          );
                        })}
                        {sanitizedQuestion.chart_data && (
                          <Text style={styles.chartNote}>
                            Note: Visual chart available in PPTX format
                          </Text>
                        )}
                      </>
                    )}

                    {/* Qualitative Responses */}
                    {sanitizedQuestion.individual_responses && sanitizedQuestion.individual_responses.length > 0 && (
                      <>
                        {sanitizedQuestion.individual_responses.filter(Boolean).slice(0, 20).map((r, index) => {
                          const sanitizedResponse = { answer: r?.answer ?? '' };
                          return (
                            <Text key={index} style={styles.text}>
                              - {formatResponseText(sanitizedResponse.answer)}
                            </Text>
                          );
                        })}
                        {sanitizedQuestion.individual_responses.length > 20 && (
                          <Text style={styles.chartNote}>
                            ... and {sanitizedQuestion.individual_responses.length - 20} more responses
                          </Text>
                        )}
                      </>
                    )}
                  </View>
                );
              } catch (error) {
                console.error(`Failed to render question ${q?.id}:`, error);
                return (
                  <View key={`error-${qIndex}`} style={styles.questionBlock}>
                    <Text style={styles.h2}>Data Error</Text>
                    <Text style={styles.text}>
                      This question could not be displayed due to a data processing error.
                    </Text>
                  </View>
                );
              }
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
          {companyLogoUrl && (
            <View style={styles.logoContainer} fixed>
              <Image src={companyLogoUrl} style={styles.companyLogo} />
            </View>
          )}

          {/* Agency Logo - Footer */}
          {agencyLogoUrl && (
            <View style={styles.footerLogoContainer} fixed>
              <Image src={agencyLogoUrl} style={styles.agencyLogo} />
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
