import React from 'react';
import { Page, Text, View, Document, StyleSheet } from '@react-pdf/renderer';

// Create styles
const styles = StyleSheet.create({
  page: {
    flexDirection: 'column',
    backgroundColor: '#FFFFFF',
    padding: 30,
  },
  section: {
    marginBottom: 10,
  },
  heading: {
    fontSize: 18,
    marginBottom: 10,
    fontWeight: 'bold',
  },
  subheading: {
    fontSize: 14,
    marginBottom: 5,
    fontWeight: 'bold',
  },
  text: {
    fontSize: 10,
    marginBottom: 5,
  },
});

// Create Document Component
const ReportPdf = ({ data }) => (
  <Document>
    <Page size="A4" style={styles.page}>
      <View style={styles.section}>
        <Text style={styles.heading}>{data.study_overview?.project_name || 'Survey Report'}</Text>
      </View>

      {data.study_overview && (
        <View style={styles.section}>
          <Text style={styles.subheading}>Study Overview</Text>
          <Text style={styles.text}>Company: {data.study_overview.company_name}</Text>
          <Text style={styles.text}>Background: {data.study_overview.background}</Text>
          <Text style={styles.text}>Objectives: {data.study_overview.objectives}</Text>
          <Text style={styles.text}>Methodology: {data.study_overview.methodology}</Text>
          <Text style={styles.text}>Total Responses: {data.study_overview.total_responses}</Text>
        </View>
      )}

      {data.executive_summary && (
        <View style={styles.section}>
          <Text style={styles.subheading}>Executive Summary</Text>
          <Text style={styles.text}>{data.executive_summary}</Text>
        </View>
      )}

      {data.question_analysis && data.question_analysis.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.subheading}>Question Analysis</Text>
          {data.question_analysis.map((q, i) => (
            <View key={i} style={{ marginBottom: 10 }}>
              <Text style={{ fontSize: 12, fontWeight: 'bold' }}>{`Q${q.order_index + 1}: ${q.question_text}`}</Text>
              {q.answer_data && q.answer_data.map((a, j) => (
                <Text key={j} style={styles.text}>{`${a.answer}: ${a.count} (${a.percentage}%)`}</Text>
              ))}
              {q.individual_responses && q.individual_responses.map((r, k) => (
                 <Text key={k} style={styles.text}>{r.answer}</Text>
              ))}
            </View>
          ))}
        </View>
      )}

      {data.recommendations && (
        <View style={styles.section}>
          <Text style={styles.subheading}>Recommendations</Text>
          <Text style={styles.text}>{data.recommendations}</Text>
        </View>
      )}
    </Page>
  </Document>
);

export default ReportPdf;