import React from "react"
import {
  Document,
  Page,
  Text,
  View,
  StyleSheet,
} from "@react-pdf/renderer"
import { ReportData, EditableContent } from "../types"
const { htmlToText } = require("html-to-text")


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

export const ReportPdfDocument = ({
  reportData,
  sections,
  editableContent,
  reportTitle,
}: {
  reportData: ReportData
  sections: string[]
  editableContent: EditableContent
  reportTitle: string
}) => {
  return (
    <Document>
      <Page style={styles.page}>
        <Text style={styles.header}>{reportTitle}</Text>

        {reportData.study_overview && sections.includes("study_overview") && (
          <View style={styles.section}>
            <Text style={styles.h1}>Study Overview</Text>
            <View style={styles.row}>
              <Text>
                <Text style={styles.label}>Project Name: </Text>
                {reportData.study_overview.project_name}
              </Text>
              <Text>
                <Text style={styles.label}>Company: </Text>
                {reportData.study_overview.company_name}
              </Text>
            </View>
            <View style={styles.row}>
              <Text>
                <Text style={styles.label}>Responses: </Text>
                {reportData.study_overview.completed_responses} /{" "}
                {reportData.study_overview.total_responses}
              </Text>
              <Text>
                <Text style={styles.label}>Completion: </Text>
                {reportData.study_overview.completion_rate.toFixed(2)}%
              </Text>
            </View>
            <Text style={styles.text}>
              <Text style={styles.label}>Background: </Text>
              {reportData.study_overview.background}
            </Text>
            <Text style={styles.text}>
              <Text style={styles.label}>Objectives: </Text>
              {reportData.study_overview.objectives}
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
}