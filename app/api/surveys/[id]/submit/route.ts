import { createSupabaseServerClient } from "@/lib/supabase/server"
import { type NextRequest, NextResponse } from "next/server"

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const body = await request.json()
    const { responses, respondentData } = body

    const supabase = createSupabaseServerClient()

    // Verify survey exists and is active
    const { data: survey, error: surveyError } = await supabase
      .from("surveys")
      .select("id, status")
      .eq("id", id)
      .single()

    if (surveyError || !survey || survey.status !== "active") {
      return NextResponse.json({ error: "Survey not found or not active" }, { status: 404 })
    }

    // Create survey response
    const { data: surveyResponse, error: responseError } = await supabase
      .from("survey_responses")
      .insert({
        survey_id: id,
        respondent_data: respondentData || {},
        completed_at: new Date().toISOString(),
        ip_address: request.ip,
        user_agent: request.headers.get("user-agent"),
      })
      .select()
      .single()

    if (responseError) {
      console.error("Error creating survey response:", responseError)
      return NextResponse.json({ error: "Failed to create response" }, { status: 500 })
    }

    // Create question responses
    if (responses && Object.keys(responses).length > 0) {
      const questionResponses = Object.entries(responses).map(([questionId, answer]) => ({
        survey_response_id: surveyResponse.id,
        question_id: questionId,
        answer_text: typeof answer === "string" ? answer : null,
        answer_data: typeof answer === "object" ? answer : { value: answer },
      }))

      const { error: questionsError } = await supabase.from("question_responses").insert(questionResponses)

      if (questionsError) {
        console.error("Error creating question responses:", questionsError)
        return NextResponse.json({ error: "Failed to save responses" }, { status: 500 })
      }
    }

    return NextResponse.json({ success: true, responseId: surveyResponse.id })
  } catch (error) {
    console.error("Error in survey submission:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
