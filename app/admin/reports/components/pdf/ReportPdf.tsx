import React from 'react';
import { Page, Text, View, Document, StyleSheet } from '@react-pdf/renderer';
import { htmlToText } from "html-to-text"

// #region --- TYPE DEFINITIONS ---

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
  [key: string]: any // For dynamic access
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
    backgroundColor: "#ffffff",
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
})

const ReportPdf = ({
  reportData,
  sections,
  editableContent,
  reportTitle,
}: {
  reportData: ReportData
  sections: string[]
  editableContent: EditableContent
  reportTitle: string
}) => (
  <Document>
    <Page style={styles.page}>
      <Text style={styles.header}>{reportTitle}</Text>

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

      {sections.includes("executive_summary") &&
        editableContent.executive_summary && (
          <View style={styles.section}>
            <Text style={styles.h1}>Executive Summary</Text>
            <Text style={styles.text}>
              {htmlToText(editableContent.executive_summary)}
            </Text>
          </View>
        )}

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
                {q.answer_data &&
                  q.answer_data.map((a, index) => (
                    <View key={index} style={styles.answerRow}>
                      <Text>{a.answer}</Text>
                      <Text>
                        {a.count} ({a.percentage?.toFixed(1)}%)
                      </Text>
                    </View>
                  ))}
                {q.individual_responses &&
                  q.individual_responses.map((r, index) => (
                    <Text key={index} style={styles.text}>
                      - {r.answer}
                    </Text>
                  ))}
              </View>
            ))}
          </View>
        )}
    </Page>
  </Document>
)

export default ReportPdf;
