import { createServiceRoleClient } from "@/lib/supabase/server"
import { SurveyResultsContent } from "@/components/survey-results-content"
import { notFound } from "next/navigation"

// Helper function to process survey data (mirrors the logic from SurveyResults component)
const processSurveyData = (survey: any) => {
  const totalResponses = survey.survey_responses.length
  const completedResponses = survey.survey_responses.filter(
    (r: any) => r.completed_at
  ).length
  const completionRate =
    totalResponses > 0 ? (completedResponses / totalResponses) * 100 : 0

  const questionResults = survey.questions
    .map((question: any) => {
      const responses = question.question_responses || []
      const isQualitative = [
        "text_short",
        "text_long",
        "email",
        "picture_upload",
        "video_upload",
        "audio_recording",
      ].includes(question.question_type)

      if (isQualitative) {
        const individualResponses = responses
          .map(
            (response: any) => response.file_url || response.answer_text
          )
          .filter((res: any): res is string => !!res)
        return {
          ...question,
          responses: responses.length,
          isQualitative: true,
          individualResponses,
          answerData: [],
        }
      } else {
        const answerCounts = responses.reduce(
          (acc: Record<string, number>, response: any) => {
            if (question.question_type === "multiple_choice") {
              if (Array.isArray(response.answer_data)) {
                response.answer_data.forEach((answer: any) => {
                  if (answer) {
                    acc[answer] = (acc[answer] || 0) + 1
                  }
                })
              }
            } else {
              const answer =
                response.answer_text || JSON.stringify(response.answer_data)
              if (answer) {
                acc[answer] = (acc[answer] || 0) + 1
              }
            }
            return acc
          },
          {}
        )

        const totalQuestionResponses = responses.length
        const denominator = totalQuestionResponses

        return {
          ...question,
          responses: totalQuestionResponses,
          isQualitative: false,
          answerData: Object.entries(answerCounts)
            .map(([answer, count]) => ({
              answer,
              count,
              percentage:
                denominator > 0
                  ? ((count / denominator) * 100).toFixed(1)
                  : "0.0",
            }))
            .sort((a: any, b: any) => b.count - a.count),
          individualResponses: [],
        }
      }
    })
    .sort((a: any, b: any) => a.order_index - b.order_index)

  return {
    totalResponses,
    completedResponses,
    completionRate,
    questionResults,
  }
}


export default async function ReportPage({ params }: { params: { id: string } }) {
  const surveyId = params.id
  if (!surveyId) {
    notFound()
  }

  const supabase = createServiceRoleClient()
  if (!supabase) {
      // Or handle this case more gracefully
      throw new Error("Supabase client failed to initialize")
  }

  const { data: survey, error } = await supabase
    .from("surveys")
    .select(
      `
      id,
      title,
      status,
      created_at,
      questions (
        id,
        question_text,
        question_type,
        order_index,
        question_responses (
          answer_text,
          answer_data,
          file_url
        )
      ),
      survey_responses (
        completed_at
      )
    `
    )
    .eq("id", surveyId)
    .single()

  if (error || !survey) {
    notFound()
  }

  const processedData = processSurveyData(survey)

  return (
      <SurveyResultsContent
        survey={survey}
        totalResponses={processedData.totalResponses}
        completedResponses={processedData.completedResponses}
        completionRate={processedData.completionRate}
        questionResults={processedData.questionResults}
      ></SurveyResultsContent>
  )
}