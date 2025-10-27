import React from "react"
import {
  Document,
  Page,
  Text,
  View,
  StyleSheet,
  Font,
} from "@react-pdf/renderer"

// Register fonts
Font.register({
  family: "Inter",
  fonts: [
    {
      src: "https://fonts.gstatic.com/s/inter/v12/UcC73FwrK3iLTeHuS_fvQtMwCp50KnMa1ZL7.woff2",
      fontWeight: 400,
    },
    {
      src: "https://fonts.gstatic.com/s/inter/v12/UcC73FwrK3iLTeHuS_fvQtMwCp50KnMa1ZL7.woff2",
      fontWeight: 600,
    },
  ],
})

const styles = StyleSheet.create({
  page: {
    fontFamily: "Inter",
    padding: "40px 20px",
  },
  title: {
    fontSize: 24,
    marginBottom: 20,
    textAlign: "center",
  },
  section: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 18,
    marginBottom: 10,
    fontWeight: 600,
  },
  question: {
    marginBottom: 10,
  },
  questionText: {
    fontSize: 14,
    marginBottom: 5,
  },
  answer: {
    fontSize: 12,
    marginLeft: 10,
  },
})

export function ReportPdf({ survey }) {
  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <Text style={styles.title}>{survey.title}</Text>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Survey Responses</Text>
          {survey.questions.map((question, index) => (
            <View key={index} style={styles.question}>
              <Text style={styles.questionText}>{question.question_text}</Text>
              {question.question_responses.map((response, rIndex) => (
                <Text key={rIndex} style={styles.answer}>
                  - {response.answer_text || "No response"}
                </Text>
              ))}
            </View>
          ))}
        </View>
      </Page>
    </Document>
  )
}
