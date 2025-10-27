"use client"
import React from 'react';
import { Page, Text, View, Document, StyleSheet, Image } from '@react-pdf/renderer';
import { htmlToText } from "html-to-text";
import he from 'he';

// #region --- TYPE DEFINITIONS ---

interface QuestionAnalysisData {
  id: string;
  question_text: string;
  question_type: string;
  order_index: number;
  responses_count: number;
  answer_data: { answer: string; count?: number; percentage?: number }[] | null;
  individual_responses: { answer: string | string[] }[] | null;
  chart_data?: {
    type: 'bar' | 'pie' | 'line';
    labels: string[];
    datasets: { label: string; data: number[] }[];
  };
}

interface RawResponseData {
  respondent_id: string;
  submitted_at: string;
  responses: Record<string, any>;
}

interface StudyOverviewData {
  project_name: string;
  background: string;
  objectives: string;
  methodology: string;
  total_responses: number;
  company_name: string;
  total_questions: number;
  completed_responses: number;
  completion_rate: number;
  status: string;
}

interface ReportData {
  study_overview?: StudyOverviewData;
  question_analysis?: QuestionAnalysisData[];
  raw_responses?: RawResponseData[];
  [key: string]: any;
}

interface EditableContent {
  [key: string]: string | undefined;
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
  },
  error: {
    fontSize: 12,
    color: "red",
    textAlign: "center",
    margin: 20,
  },
});

// Helper function to safely format response text (handles strings, arrays, objects)
const formatResponseText = (text: any): string => {
  console.log('formatResponseText input:', { text, type: typeof text }); // Debug log
  if (text === null || text === undefined) return "N/A";

  // Handle arrays (for multiple choice questions)
  if (Array.isArray(text)) {
    const formatted = text
      .filter(item => item !== null && item !== undefined)
      .map(item => {
        if (typeof item === 'string') {
          try {
            return he.decode(item).trim();
          } catch (error) {
            console.warn('Error decoding array item:', item, error);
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
      console.warn('Error decoding text:', text, error);
      return String(text).trim() || "N/A";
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
};

// Helper function to safely format question type
const formatQuestionType = (type: any): string => {
  console.log('formatQuestionType input:', { type, typeOf: typeof type }); // Debug log
  if (typeof type !== 'string' || type === null || type === undefined) {
    console.warn('Invalid question_type:', { type, typeOf: typeof type });
    return "Unknown";
  }
  try {
    return type.replace(/_/g, " ");
  } catch (error) {
    console.error('Error in formatQuestionType:', error, 'Type:', type);
    return "Unknown";
  }
};

// Helper function to safely convert HTML to text
const safeHtmlToText = (html: string | null | undefined): string => {
  console.log('safeHtmlToText input:', { html, type: typeof html }); // Debug log
  if (!html || typeof html !== 'string') return "N/A";
  try {
    const converted = htmlToText(html);
    const trimmed = converted.trim();
    return trimmed || "N/A";
  } catch (error) {
    console.error('Error in safeHtmlToText:', error, 'Input:', html);
    return "N/A";
  }
};

// Error boundary component
class PdfErrorBoundary extends React.Component<{ children: React.ReactNode }, { hasError: boolean; error: Error | null }> {
  state = { hasError: false, error: null };

  static getDerivedStateFromError(error: Error) {
    console.error('ErrorBoundary caught error:', error);
    return { hasError: true, error };
  }

  render() {
    if (this.state.hasError) {
      return (
        <Document>
          <Page style={styles.page}>
            <Text style={styles.error}>
              Error rendering PDF: {this.state.error?.message || 'Unknown error'}
            </Text>
          </Page>
        </Document>
      );
    }
    return this.props.children;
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
  reportData?: ReportData;
  sections?: string[];
  editableContent?: EditableContent;
  reportTitle?: string;
  companyLogoUrl?: string;
  agencyLogoUrl?: string;
}) => {
  // Log props for debugging
  console.log('ReportPdf props:', JSON.stringify({ reportData, sections, editableContent, reportTitle, companyLogoUrl, agencyLogoUrl }, null, 2));

  // Safely access data with defensive checks
  const safeReportData = reportData ?? {};
  const studyOverview = safeReportData.study_overview ?? {};
  const questionAnalysis = Array.isArray(safeReportData.question_analysis)
    ? safeReportData.question_analysis.filter(q => {
        if (!q || typeof q !== 'object' || !q.id) {
          console.warn('Invalid question data:', q);
          return false;
        }
        return true;
      })
    : [];
  const rawResponses = Array.isArray(safeReportData.raw_responses)
    ? safeReportData.raw_responses.filter(r => {
        if (!r || typeof r !== 'object') {
          console.warn('Invalid raw response:', r);
          return false;
        }
        return true;
      })
    : [];
  const validSections = Array.isArray(sections) ? sections : [];

  console.log('Processed data:', { studyOverview, questionAnalysis, rawResponses, validSections }); // Debug log

  // Build ALL pages upfront
  const allPages = [];

  // === MAIN PAGE ===
  const mainPageContent = [];

  // Logos
  const companyLogo = companyLogoUrl && typeof companyLogoUrl === 'string' && companyLogoUrl.length > 0 ? (
    <View style={styles.logoContainer} fixed>
      <Image src={companyLogoUrl} style={styles.companyLogo} />
    </View>
  ) : null;

  const agencyLogo = agencyLogoUrl && typeof agencyLogoUrl === 'string' && agencyLogoUrl.length > 0 ? (
    <View style={styles.footerLogoContainer} fixed>
      <Image src={agencyLogoUrl} style={styles.agencyLogo} />
    </View>
  ) : null;

  // Header
  mainPageContent.push(
    <Text key="header" style={styles.header}>{reportTitle || 'Report'}</Text>
  );

  // Study Overview
  if (studyOverview && validSections.includes('study_overview')) {
    mainPageContent.push(
      <View key="study-overview" style={styles.section}>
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
    );
  }

  // Executive Summary
  if (validSections.includes("executive_summary") && editableContent.executive_summary && typeof editableContent.executive_summary === 'string') {
    mainPageContent.push(
      <View key="exec-summary" style={styles.section}>
        <Text style={styles.h1}>Executive Summary</Text>
        <Text style={styles.text}>
          {safeHtmlToText(editableContent.executive_summary)}
        </Text>
      </View>
    );
  }

  // Recommendations
  if (validSections.includes("recommendations") && editableContent.recommendations && typeof editableContent.recommendations === 'string') {
    mainPageContent.push(
      <View key="recommendations" style={styles.section}>
        <Text style={styles.h1}>Recommendations</Text>
        <Text style={styles.text}>
          {safeHtmlToText(editableContent.recommendations)}
        </Text>
      </View>
    );
  }

  // Question Analysis
  if (validSections.includes("question_analysis") && questionAnalysis.length > 0) {
    const questionBlocks = [];

    for (let qIdx = 0; qIdx < questionAnalysis.length; qIdx++) {
      const q = questionAnalysis[qIdx];

      if (!q || typeof q !== 'object' || !q.id) {
        console.warn('Skipping invalid question data at index:', qIdx, q);
        continue;
      }

      console.log('Processing question:', q.id, q.question_text); // Debug log

      const blockContent = [];

      // Question header
      blockContent.push(
        <Text key={`q-header-${qIdx}`} style={styles.h2}>
          {formatResponseText(q.question_text)}
        </Text>
      );

      blockContent.push(
        <Text key={`q-meta-${qIdx}`} style={styles.text}>
          Type: {formatQuestionType(q.question_type)} | Responses: {q.responses_count || 0}
        </Text>
      );

      // Answer data
      if (Array.isArray(q.answer_data)) {
        for (let aIdx = 0; aIdx < q.answer_data.length; aIdx++) {
          const a = q.answer_data[aIdx];
          if (a && typeof a === 'object' && (a.answer !== null && a.answer !== undefined)) {
            blockContent.push(
              <View key={`a-${qIdx}-${aIdx}`} style={styles.answerRow}>
                <Text>{formatResponseText(a.answer)}</Text>
                <Text>
                  {typeof a.count === 'number' ? a.count : 0} (
                  {typeof a.percentage === 'number' ? a.percentage.toFixed(1) : '0.0'}%)
                </Text>
              </View>
            );
          }
        }

        if (q.answer_data.length > 0 && q.chart_data) {
          blockContent.push(
            <Text key={`chart-${qIdx}`} style={styles.chartNote}>
              Note: Visual chart available in PPTX format
            </Text>
          );
        }
      }

      // Individual responses
      if (Array.isArray(q.individual_responses)) {
        const limit = Math.min(20, q.individual_responses.length);
        for (let rIdx = 0; rIdx < limit; rIdx++) {
          const r = q.individual_responses[rIdx];
          if (r && typeof r === 'object' && (r.answer !== null && r.answer !== undefined)) {
            blockContent.push(
              <Text key={`r-${qIdx}-${rIdx}`} style={styles.text}>
                - {formatResponseText(r.answer)}
              </Text>
            );
          }
        }

        if (q.individual_responses.length > 20) {
          blockContent.push(
            <Text key={`more-${qIdx}`} style={styles.chartNote}>
              ... and {q.individual_responses.length - 20} more responses
            </Text>
          );
        }
      }

      questionBlocks.push(
        <View key={`q-block-${q.id}`} style={styles.questionBlock}>
          {blockContent}
        </View>
      );
    }

    if (questionBlocks.length > 0) {
      mainPageContent.push(
        <View key="question-analysis" style={styles.section}>
          <Text style={styles.h1}>Question Analysis</Text>
          {questionBlocks}
        </View>
      );
    }
  }

  // Add main page
  allPages.push(
    <Page key="main-page" style={styles.page}>
      {companyLogo}
      {agencyLogo}
      {mainPageContent}
    </Page>
  );

  // === RAW RESPONSE PAGES ===
  if (validSections.includes("raw_responses")) {
    for (let idx = 0; idx < rawResponses.length; idx++) {
      const response = rawResponses[idx];

      if (!response || typeof response !== 'object') {
        console.warn('Skipping invalid raw response at index:', idx, response);
        continue;
      }

      console.log('Processing raw response:', response.respondent_id); // Debug log

      const responseContent = [];

      responseContent.push(
        <Text key={`title-${idx}`} style={styles.h1}>
          Raw Response {idx + 1} of {rawResponses.length}
        </Text>
      );

      responseContent.push(
        <View key={`block-${idx}`} style={styles.responseBlock}>
          <Text style={styles.responseHeader}>
            Respondent: {formatResponseText(response.respondent_id)}
          </Text>
          <Text style={styles.responseText}>
            Submitted: {formatResponseText(response.submitted_at)}
          </Text>
        </View>
      );

      responseContent.push(
        <Text key={`resp-header-${idx}`} style={styles.h2}>Responses:</Text>
      );

      if (response.responses && typeof response.responses === 'object') {
        const entries = Object.entries(response.responses);
        for (let eIdx = 0; eIdx < entries.length; eIdx++) {
          const [key, value] = entries[eIdx];
          responseContent.push(
            <View key={`entry-${idx}-${eIdx}`} style={styles.section}>
              <Text style={styles.label}>{formatResponseText(key)}:</Text>
              <Text style={styles.text}>{formatResponseText(value)}</Text>
            </View>
          );
        }
      }

      allPages.push(
        <Page key={`raw-page-${idx}`} style={styles.page}>
          {companyLogo}
          {agencyLogo}
          {responseContent}
        </Page>
      );
    }
  }

  return (
    <PdfErrorBoundary>
      <Document>{allPages}</Document>
    </PdfErrorBoundary>
  );
};

// Note: To ensure client-side rendering, use dynamic import in the parent component:
// import dynamic from 'next/dynamic';
// const ReportPdf = dynamic(() => import('./ReportPdf'), { ssr: false });

export default ReportPdf;
