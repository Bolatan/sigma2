import { NextResponse } from "next/server"
import { createServiceRoleClient } from "@/lib/supabase/server"
import { SurveyResultsContent } from "@/components/survey-results-content"
import ReactDOMServer from "react-dom/server"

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

export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const surveyId = params.id
    if (!surveyId) {
      return new NextResponse("Survey ID is required", { status: 400 })
    }

    const supabase = createServiceRoleClient()
    if (!supabase) {
        return new NextResponse("Supabase client failed to initialize", { status: 500 })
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

    if (error) {
      console.error("Error fetching survey for report:", error)
      if (error.code === "PGRST116") {
         return new NextResponse("Survey not found", { status: 404 })
      }
      throw error
    }

    if (!survey) {
      return new NextResponse("Survey not found", { status: 404 })
    }

    const processedData = processSurveyData(survey)

    const surveyForRender = {
      title: survey.title,
      status: survey.status,
      created_at: survey.created_at,
    }

    const htmlContent = ReactDOMServer.renderToString(
      <SurveyResultsContent
        survey={surveyForRender}
        totalResponses={processedData.totalResponses}
        completedResponses={processedData.completedResponses}
        completionRate={processedData.completionRate}
        questionResults={processedData.questionResults}
      />
    )

    // Wrap the content in a full HTML document with Tailwind CSS
    const fullHtml = `
      <!DOCTYPE html>
      <html lang="en">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Survey Report</title>
        <script src="https://cdn.tailwindcss.com"></script>
      </head>
      <body>
        <div id="root">${htmlContent}</div>
      </body>
      </html>
    `

    return new NextResponse(fullHtml, {
      status: 200,
      headers: {
        "Content-Type": "text/html",
      },
    })
  } catch (error) {
    console.error("Failed to generate HTML report:", error)
    return new NextResponse("Internal Server Error", { status: 500 })
  }
}