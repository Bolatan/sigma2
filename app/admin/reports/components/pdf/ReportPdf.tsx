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

// Helper function to safely format response text (handles strings, arrays, objects)
const formatResponseText = (text: any): string => {
  if (text === null || text === undefined) return "N/A";
  
  // Handle arrays (for multiple choice questions)
  if (Array.isArray(text)) {
    const formatted = text
      .filter(item => item !== null && item !== undefined)
      .map(item => {
        if (typeof item === 'string') {
          try {
            return he.decode(item).trim();
          } catch {
            return String(item).trim();
          }
        }
        return String(item);
      })
      .filter(item => item);
    
    return formatted.length > 0 ? formatted.join(", ") : "N/A";
  }
  
  // Handle strings
  if (typeof text === 'string') {
    try {
      const decoded = he.decode(text);
      const trimmed = decoded.trim();
      return trimmed || "N/A";
    } catch (error) {
      console.error("Error formatting response text:", error);
      const trimmed = text.trim();
      return trimmed || "N/A";
    }
  }
  
  // Handle objects
  if (typeof text === 'object') {
    try {
      return JSON.stringify(text);
    } catch {
      return "N/A";
    }
  }
  
  // Handle everything else
  try {
    const str = String(text).trim();
    return str || "N/A";
  } catch {
    return "N/A";
  }
}

// Helper function to safely format question type
const formatQuestionType = (type: string | null | undefined): string => {
  if (!type || typeof type !== 'string') return "Unknown";
  try {
    return type.replace(/_/g, " ");
  } catch (error) {
    console.error("Error formatting question type:", error);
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
    console.error("Error converting HTML to text:", error);
    return "N/A";
  }
}

// Validation function to ensure data integrity
const validateReportData = (data: ReportData): ReportData => {
  const validated = { ...data };
  
  // Validate question_analysis
  if (validated.question_analysis) {
    validated.question_analysis = validated.question_analysis
      .filter(q => q && typeof q === 'object' && q.id)
      .map(q => ({
        ...q,
        id: q.id || `question-${Math.random()}`,
        question_text: typeof q.question_text === 'string' ? q.question_text : '',
        question_type: typeof q.question_type === 'string' ? q.question_type : 'unknown',
        order_index: typeof q.order_index === 'number' ? q.order_index : 0,
        responses_count: typeof q.responses_count === 'number' ? q.responses_count : 0,
        answer_data: Array.isArray(q.answer_data) ? q.answer_data : null,
        individual_responses: Array.isArray(q.individual_responses) ? q.individual_responses : null,
      }));
  }
  
  // Validate raw_responses
  if (validated.raw_responses) {
    validated.raw_responses = validated.raw_responses.filter(r => r && typeof r === 'object');
  }
  
  return validated;
};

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
  // Validate data before rendering
  const validatedData = validateReportData(reportData);
  
  // Null-safe access to study_overview
  const studyOverview = validatedData?.study_overview;

  // Filter valid sections
  const validSections = Array.isArray(sections) ? sections : [];

  return (
    <Document>
      <Page style={styles.page}>
        {/* Company Logo - Header */}
        {companyLogoUrl && typeof companyLogoUrl === 'string' && companyLogoUrl.length > 0 && (
          <View style={styles.logoContainer} fixed>
            <Image src={companyLogoUrl} style={styles.companyLogo} />
          </View>
        )}

        {/* Agency Logo - Footer */}
        {agencyLogoUrl && typeof agencyLogoUrl === 'string' && agencyLogoUrl.length > 0 && (
          <View style={styles.footerLogoContainer} fixed>
            <Image src={agencyLogoUrl} style={styles.agencyLogo} />
          </View>
        )}

        <Text style={styles.header}>{reportTitle || 'Report'}</Text>

        {/* Study Overview */}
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
        {validSections.includes("executive_summary") &&
          editableContent.executive_summary && 
          typeof editableContent.executive_summary === 'string' && (
            <View style={styles.section}>
              <Text style={styles.h1}>Executive Summary</Text>
              <Text style={styles.text}>
                {safeHtmlToText(editableContent.executive_summary)}
              </Text>
            </View>
          )}

        {/* Recommendations */}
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

        {/* Question Analysis */}
        {validatedData.question_analysis &&
          Array.isArray(validatedData.question_analysis) &&
          validatedData.question_analysis.length > 0 &&
          validSections.includes("question_analysis") && (
            <View style={styles.section}>
              <Text style={styles.h1}>Question Analysis</Text>
              {validatedData.question_analysis.map((q) => {
                if (!q || typeof q !== 'object' || !q.id) return null;
                
                const questionText = formatResponseText(q.question_text);
                const questionType = formatQuestionType(q.question_type);
                const responsesCount = typeof q.responses_count === 'number' ? q.responses_count : 0;
                
                return (
                  <View key={q.id} style={styles.questionBlock}>
                    <Text style={styles.h2}>
                      {questionText}
                    </Text>
                    <Text style={styles.text}>
                      Type: {questionType} | Responses: {responsesCount}
                    </Text>
                    
                    {/* Quantitative Data */}
                    {Array.isArray(q.answer_data) && q.answer_data.length > 0 && (
                      <View>
                        {q.answer_data.map((a, index) => {
                          if (!a || typeof a !== 'object') return null;
                          
                          const answer = formatResponseText(a.answer);
                          const count = typeof a.count === 'number' ? a.count : 0;
                          const percentage = typeof a.percentage === 'number' ? a.percentage.toFixed(1) : '0.0';
                          
                          return (
                            <View key={index} style={styles.answerRow}>
                              <Text>{answer}</Text>
                              <Text>{count} ({percentage}%)</Text>
                            </View>
                          );
                        })}
                        {q.chart_data && (
                          <Text style={styles.chartNote}>
                            Note: Visual chart available in PPTX format
                          </Text>
                        )}
                      </View>
                    )}
                    
                    {/* Qualitative/Individual Responses */}
                    {Array.isArray(q.individual_responses) && q.individual_responses.length > 0 && (
                      <View>
                        {q.individual_responses.slice(0, 20).map((r, index) => {
                          if (!r || typeof r !== 'object') return null;
                          
                          const answer = formatResponseText(r.answer);
                          
                          return (
                            <Text key={index} style={styles.text}>
                              - {answer}
                            </Text>
                          );
                        })}
                        {q.individual_responses.length > 20 && (
                          <Text style={styles.chartNote}>
                            ... and {q.individual_responses.length - 20} more responses
                          </Text>
                        )}
                      </View>
                    )}
                  </View>
                );
              })}
            </View>
          )}
      </Page>

      {/* Raw Responses - New Pages */}
      {Array.isArray(validatedData.raw_responses) &&
        validatedData.raw_responses.length > 0 &&
        validSections.includes("raw_responses") &&
        validatedData.raw_responses.map((response, idx) => {
          if (!response || typeof response !== 'object') return null;
          
          return (
            <Page key={`response-${idx}`} style={styles.page}>
              {/* Company Logo - Header */}
              {companyLogoUrl && typeof companyLogoUrl === 'string' && companyLogoUrl.length > 0 && (
                <View style={styles.logoContainer} fixed>
                  <Image src={companyLogoUrl} style={styles.companyLogo} />
                </View>
              )}

              {/* Agency Logo - Footer */}
              {agencyLogoUrl && typeof agencyLogoUrl === 'string' && agencyLogoUrl.length > 0 && (
                <View style={styles.footerLogoContainer} fixed>
                  <Image src={agencyLogoUrl} style={styles.agencyLogo} />
                </View>
              )}

              <Text style={styles.h1}>
                Raw Response {idx + 1} of {validatedData.raw_responses?.length || 0}
              </Text>

              <View style={styles.responseBlock}>
                <Text style={styles.responseHeader}>
                  Respondent: {formatResponseText(response.respondent_id)}
                </Text>
                <Text style={styles.responseText}>
                  Submitted: {formatResponseText(response.submitted_at)}
                </Text>
              </View>

              {response.responses && typeof response.responses === 'object' && (
                <View>
                  <Text style={styles.h2}>Responses:</Text>
                  {Object.entries(response.responses).map(([key, value], entryIdx) => {
                    const formattedKey = formatResponseText(key);
                    const formattedValue = formatResponseText(value);
                    
                    return (
                      <View key={entryIdx} style={styles.section}>
                        <Text style={styles.label}>{formattedKey}:</Text>
                        <Text style={styles.text}>{formattedValue}</Text>
                      </View>
                    );
                  })}
                </View>
              )}
            </Page>
          );
        })}
    </Document>
  );
}

export default ReportPdf;
