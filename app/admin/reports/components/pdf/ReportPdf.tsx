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
    answer: string | string[]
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
  if (!type || typeof type !== 'string') return "Unknown";
  try {
    return type.replace(/_/g, " ");
  } catch (error) {
    return "Unknown";
  }
}

// Helper function to safely convert HTML to text
const safeHtmlToText = (html: string | null | undefined): string => {
  if (!html || typeof html !== 'string') return "N/A";
  try {
    const converted = htmlToText(html);
    const trimmed = converted.trim();
    return trimmed || "N/A";
  } catch (error) {
    return "N/A";
  }
}

const ReportPdf = ({
  reportData = {},
  sections = [],
  editableContent = {},
  reportTitle = "Report",
  companyLogoUrl,
  agencyLogoUrl,
}: {
  reportData?: ReportData
  sections?: string[]
  editableContent?: EditableContent
  reportTitle?: string
  companyLogoUrl?: string
  agencyLogoUrl?: string
}) => {
  // Safely access data
  const studyOverview = reportData?.study_overview;
  const questionAnalysis = Array.isArray(reportData?.question_analysis) ? reportData.question_analysis : [];
  const rawResponses = Array.isArray(reportData?.raw_responses) ? reportData.raw_responses : [];
  const validSections = Array.isArray(sections) ? sections : [];

  // Build question components
  const questionComponents = [];
  
  for (let qIdx = 0; qIdx < questionAnalysis.length; qIdx++) {
    const q = questionAnalysis[qIdx];
    
    // Skip invalid questions
    if (!q || typeof q !== 'object' || !q.id) continue;
    
    const answerDataComponents = [];
    const individualResponseComponents = [];
    const allComponents = [];

    // Build answer data components
    if (Array.isArray(q.answer_data) && q.answer_data.length > 0) {
      for (let i = 0; i < q.answer_data.length; i++) {
        const a = q.answer_data[i];
        if (a && typeof a === 'object' && a.answer !== null && a.answer !== undefined) {
          answerDataComponents.push(
            <View key={`answer-${qIdx}-${i}`} style={styles.answerRow}>
              <Text>{formatResponseText(a.answer)}</Text>
              <Text>
                {typeof a.count === 'number' ? a.count : 0} (
                {typeof a.percentage === 'number' ? a.percentage.toFixed(1) : '0.0'}%)
              </Text>
            </View>
          );
        }
      }
      
      // Add chart note if we have answer data and chart data
      if (answerDataComponents.length > 0 && q.chart_data) {
        answerDataComponents.push(
          <Text key={`chart-note-${qIdx}`} style={styles.chartNote}>
            Note: Visual chart available in PPTX format
          </Text>
        );
      }
    }

    // Build individual response components
    if (Array.isArray(q.individual_responses) && q.individual_responses.length > 0) {
      const limit = Math.min(20, q.individual_responses.length);
      for (let i = 0; i < limit; i++) {
        const r = q.individual_responses[i];
        if (r && typeof r === 'object' && r.answer !== null && r.answer !== undefined) {
          individualResponseComponents.push(
            <Text key={`individual-${qIdx}-${i}`} style={styles.text}>
              - {formatResponseText(r.answer)}
            </Text>
          );
        }
      }

      if (q.individual_responses.length > 20 && individualResponseComponents.length > 0) {
        individualResponseComponents.push(
          <Text key={`more-${qIdx}`} style={styles.chartNote}>
            ... and {q.individual_responses.length - 20} more responses
          </Text>
        );
      }
    }

    // Add header
    allComponents.push(
      <Text key={`header-${qIdx}`} style={styles.h2}>
        {formatResponseText(q.question_text)}
      </Text>
    );
    
    allComponents.push(
      <Text key={`meta-${qIdx}`} style={styles.text}>
        Type: {formatQuestionType(q.question_type)} | Responses: {q.responses_count || 0}
      </Text>
    );
    
    // Add answer data if exists
    if (answerDataComponents.length > 0) {
      allComponents.push(...answerDataComponents);
    }
    
    // Add individual responses if exists
    if (individualResponseComponents.length > 0) {
      allComponents.push(...individualResponseComponents);
    }

    // Only add the question block if we have content
    if (allComponents.length > 0) {
      questionComponents.push(
        <View key={q.id} style={styles.questionBlock}>
          {allComponents}
        </View>
      );
    }
  }

  // Build raw response pages
  const rawResponsePages = rawResponses
    .filter(r => r && typeof r === 'object')
    .map((response, idx) => {
      const responseEntries = [];
      
      if (response.responses && typeof response.responses === 'object') {
        const entries = Object.entries(response.responses);
        for (let i = 0; i < entries.length; i++) {
          const [key, value] = entries[i];
          responseEntries.push(
            <View key={`entry-${i}`} style={styles.section}>
              <Text style={styles.label}>{formatResponseText(key)}:</Text>
              <Text style={styles.text}>{formatResponseText(value)}</Text>
            </View>
          );
        }
      }

      return (
        <Page key={`response-${idx}`} style={styles.page}>
          {companyLogoUrl && typeof companyLogoUrl === 'string' && companyLogoUrl.length > 0 && (
            <View style={styles.logoContainer} fixed>
              <Image src={companyLogoUrl} style={styles.companyLogo} />
            </View>
          )}

          {agencyLogoUrl && typeof agencyLogoUrl === 'string' && agencyLogoUrl.length > 0 && (
            <View style={styles.footerLogoContainer} fixed>
              <Image src={agencyLogoUrl} style={styles.agencyLogo} />
            </View>
          )}

          <Text style={styles.h1}>
            Raw Response {idx + 1} of {rawResponses.length}
          </Text>

          <View style={styles.responseBlock}>
            <Text style={styles.responseHeader}>
              Respondent: {formatResponseText(response.respondent_id)}
            </Text>
            <Text style={styles.responseText}>
              Submitted: {formatResponseText(response.submitted_at)}
            </Text>
          </View>

          <Text style={styles.h2}>Responses:</Text>
          {responseEntries}
        </Page>
      );
    });

  return (
    <Document>
      <Page style={styles.page}>
        {companyLogoUrl && typeof companyLogoUrl === 'string' && companyLogoUrl.length > 0 && (
          <View style={styles.logoContainer} fixed>
            <Image src={companyLogoUrl} style={styles.companyLogo} />
          </View>
        )}

        {agencyLogoUrl && typeof agencyLogoUrl === 'string' && agencyLogoUrl.length > 0 && (
          <View style={styles.footerLogoContainer} fixed>
            <Image src={agencyLogoUrl} style={styles.agencyLogo} />
          </View>
        )}

        <Text style={styles.header}>{reportTitle || 'Report'}</Text>

        {studyOverview && validSections.includes('study_overview') && (
          <View style={styles.section}>
            <Text style={styles.h1}>Study Overview</Text>
            <View style={styles.row}>
              <Text>
                <Text style={styles.label}>Project Name: </Text>
                {studyOverview.project_name || 'N/A'}
              </Text>
              <Text>
                <Text style={styles.label}>Company: </Text>
                {studyOverview.company_name || 'N/A'}
              </Text>
            </View>
            <View style={styles.row}>
              <Text>
                <Text style={styles.label}>Responses: </Text>
                {studyOverview.completed_responses || 0} / {studyOverview.total_responses || 0}
              </Text>
              <Text>
                <Text style={styles.label}>Completion: </Text>
                {typeof studyOverview.completion_rate === 'number' ? studyOverview.completion_rate.toFixed(2) : '0.00'}%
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
            {reportData.question_analysis.filter(Boolean).map((q) => (
              <View key={q.id} style={styles.questionBlock}>
                <Text style={styles.h2}>
                  {formatResponseText(q.question_text) || "Question text not available"}
                </Text>
                <Text style={styles.text}>
                  Type: {formatQuestionType(q.question_type)} | Responses:{" "}
                  {q.responses_count ?? 0}
                </Text>
                
                {/* Quantitative Data */}
                {q.answer_data && q.answer_data.length > 0 && (
                  <>
                    {q.answer_data.filter(Boolean).map((a, index) => (
                      <View key={index} style={styles.answerRow}>
                        <Text>{formatResponseText(a.answer)}</Text>
                        <Text>
                          {a.count ?? 0} ({(a.percentage ?? 0).toFixed(1)}%)
                        </Text>
                      </View>
                    ))}
                    {q.chart_data && (
                      <Text style={styles.chartNote}>
                        Note: Visual chart available in PPTX format
                      </Text>
                    )}
                  </>
                )}
                
                {/* Qualitative Responses */}
                {q.individual_responses && q.individual_responses.length > 0 && (
                  <>
                    {q.individual_responses.filter(Boolean).slice(0, 20).map((r, index) => (
                      <Text key={index} style={styles.text}>
                        - {formatResponseText(r.answer)}
                      </Text>
                    ))}
                    {q.individual_responses.length > 20 && (
                      <Text style={styles.chartNote}>
                        ... and {q.individual_responses.length - 20} more responses
                      </Text>
                    )}
                  </>
                )}
              </View>
            ))}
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

        {validSections.includes("recommendations") &&
          editableContent.recommendations && 
          typeof editableContent.recommendations === 'string' && (
            <View style={styles.section}>
              <Text style={styles.h1}>Recommendations</Text>
              <Text style={styles.text}>
                {safeHtmlToText(editableContent.recommendations)}
              </Text>
            </View>
          )}

        {questionComponents.length > 0 && validSections.includes("question_analysis") && (
          <View style={styles.section}>
            <Text style={styles.h1}>Question Analysis</Text>
            {questionComponents}
          </View>
        )}
      </Page>

      {validSections.includes("raw_responses") && rawResponsePages}
    </Document>
  );
}

export default ReportPdf;
