import { randomUUID } from "crypto"
import { createSupabaseServiceRoleClient } from "@/lib/supabase/server"
import { type NextRequest, NextResponse } from "next/server"

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const body = await request.json()
    const { responses, respondentData } = body

    const supabase = createSupabaseServiceRoleClient()

    // Verify survey exists and is active
    const { data: survey, error: surveyError } = await supabase
      .from("surveys")
      .select("id, status")
      .eq("id", id)
      .single()

    if (surveyError || !survey || survey.status !== "active") {
      return NextResponse.json({ error: "Survey not found or not active" }, { status: 404 })
    }

    const ipHeader = request.headers.get("x-forwarded-for")
    const ip = ipHeader ? ipHeader.split(',')[0].trim() : undefined

    const responseId = randomUUID()

    // Create survey response
    const { error: responseError } = await supabase
      .from("survey_responses")
      .insert({
        id: responseId,
        survey_id: id,
        respondent_data: respondentData || {},
        completed_at: new Date().toISOString(),
        ip_address: ip,
        user_agent: request.headers.get("user-agent"),
      })

    if (responseError) {
      console.error("Error creating survey response:", responseError)
      return NextResponse.json({ error: "Failed to create response", details: responseError.message }, { status: 500 })
    }

    // Manually construct the surveyResponse object as we no longer get it from the DB
    const surveyResponse = { id: responseId }

    // Create question responses
    if (responses && Object.keys(responses).length > 0) {
      const questionIdsFromClient = Object.keys(responses)

      // Validate that all submitted question IDs are valid for this survey
      const { data: validQuestions, error: validationError } = await supabase
        .from("questions")
        .select("id")
        .eq("survey_id", id)
        .in("id", questionIdsFromClient)

      if (validationError) {
        console.error("Error validating questions:", validationError)
        return NextResponse.json({ error: "Failed to validate responses", details: validationError.message }, { status: 500 })
      }

      const validQuestionIds = new Set(validQuestions.map((q) => q.id))
      const allQuestionsValid = questionIdsFromClient.every((questionId) => validQuestionIds.has(questionId))

      if (!allQuestionsValid) {
        console.error("Submission contained invalid question IDs.")
        // Attempt to delete the orphaned survey response
        await supabase.from("survey_responses").delete().eq("id", surveyResponse.id)
        return NextResponse.json({ error: "Invalid question ID in submission" }, { status: 400 })
      }

      const questionResponses = Object.entries(responses).map(([questionId, answer]) => ({
        survey_response_id: surveyResponse.id,
        question_id: questionId,
        answer_text: typeof answer === "string" ? answer : null,
        answer_data: typeof answer === "string" ? null : (typeof answer === "object" ? answer : { value: answer }),
      }))

      const { error: questionsError } = await supabase.from("question_responses").insert(questionResponses)

      if (questionsError) {
        console.error("Error creating question responses:", questionsError)
        // Attempt to delete the orphaned survey response
        await supabase.from("survey_responses").delete().eq("id", surveyResponse.id)
        return NextResponse.json({ error: "Failed to save responses", details: questionsError.message }, { status: 500 })
      }
    }

    return NextResponse.json({ success: true, responseId: surveyResponse.id })
  } catch (error: any) {
    console.error("Error in survey submission:", error)
    return NextResponse.json({ error: "Internal server error", details: error.message }, { status: 500 })
  }
}
