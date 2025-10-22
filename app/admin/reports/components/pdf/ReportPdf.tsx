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

// Helper function to format response text
const formatResponseText = (text: string | null | undefined): string => {
  if (!text) return "N/A"
  // Ensure text is a string before processing
  const textStr = typeof text === 'string' ? text : String(text)
  // Decode HTML entities first, then trim any resulting whitespace
  return he.decode(textStr).trim()
}

// NEW: Helper function to safely convert HTML to text
const safeHtmlToText = (html: string | undefined | null): string => {
  if (!html) return "N/A"
  // Ensure html is a string before processing
  const htmlStr = typeof html === 'string' ? html : String(html)
  try {
    return htmlToText(htmlStr)
  } catch (error) {
    console.error('Error converting HTML to text:', error)
    return htmlStr // Return original string if conversion fails
  }
}

const ReportPdf = ({
  reportData,
  sections,
  editableContent,
  reportTitle,
  companyLogoUrl,
  agencyLogoUrl,
}: {
  reportData: ReportData
  sections: string[]
  editableContent: EditableContent
  reportTitle: string
  companyLogoUrl?: string
  agencyLogoUrl?: string
}) => (
  <Document>
    <Page style={styles.page}>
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

      <Text style={styles.header}>{reportTitle}</Text>

      {/* Study Overview */}
      {reportData.study_overview && sections.includes("study_overview") && (
        <View style={styles.section}>
          <Text style={styles.h1}>Study Overview</Text>
          <View style={styles.row}>
            <Text>
              <Text style={styles.label}>Project Name: </Text>
              {reportData.study_overview.project_name || "N/A"}
            </Text>
            <Text>
              <Text style={styles.label}>Company: </Text>
              {reportData.study_overview.company_name || "N/A"}
            </Text>
          </View>
          <View style={styles.row}>
            <Text>
              <Text style={styles.label}>Responses: </Text>
              {reportData.study_overview.completed_responses ?? 0} /{" "}
              {reportData.study_overview.total_responses ?? 0}
            </Text>
            <Text>
              <Text style={styles.label}>Completion: </Text>
              {reportData.study_overview.completion_rate?.toFixed(2) ?? "0.00"}%
            </Text>
          </View>
          <Text style={styles.text}>
            <Text style={styles.label}>Background: </Text>
            {reportData.study_overview.background || "N/A"}
          </Text>
          <Text style={styles.text}>
            <Text style={styles.label}>Objectives: </Text>
            {reportData.study_overview.objectives || "N/A"}
          </Text>
        </View>
      )}

      {/* Executive Summary - FIXED */}
      {sections.includes("executive_summary") &&
        editableContent.executive_summary && (
          <View style={styles.section}>
            <Text style={styles.h1}>Executive Summary</Text>
            <Text style={styles.text}>
              {safeHtmlToText(editableContent.executive_summary)}
            </Text>
          </View>
        )}

      {/* Recommendations - FIXED */}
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
            {reportData.question_analysis.map((q) => (
              <View key={q.id} style={styles.questionBlock}>
                <Text style={styles.h2}>{q.question_text}</Text>
                <Text style={styles.text}>
                  Type: {q.question_type.replace(/_/g, " ")} | Responses:{" "}
                  {q.responses_count}
                </Text>
                
                {/* Quantitative Data */}
                {q.answer_data && q.answer_data.length > 0 && (
                  <>
                    {q.answer_data.map((a, index) => (
                      <View key={index} style={styles.answerRow}>
                        <Text>{formatResponseText(a.answer)}</Text>
                        <Text>
                          {a.count} ({a.percentage?.toFixed(1)}%)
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
                    {q.individual_responses.slice(0, 20).map((r, index) => (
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
      reportData.raw_responses.map((response, idx) => (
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
            Raw Response {idx + 1} of {reportData.raw_responses.length}
          </Text>

          <View style={styles.responseBlock}>
            <Text style={styles.responseHeader}>
              Respondent: {response.respondent_id}
            </Text>
            <Text style={styles.responseText}>
              Submitted: {response.submitted_at}
            </Text>
          </View>

          <Text style={styles.h2}>Responses:</Text>
          {Object.entries(response.responses).map(([key, value], entryIdx) => (
            <View key={entryIdx} style={styles.section}>
              <Text style={styles.label}>{key}:</Text>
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
)

export default ReportPdf;
