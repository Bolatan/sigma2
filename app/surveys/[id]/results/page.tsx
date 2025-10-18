import { createClient } from "@/lib/supabase/server"
import { notFound } from "next/navigation"
import { SurveyResults } from "@/components/survey-results"

interface SurveyResultsPageProps {
  params: { id: string }
}

export default async function SurveyResultsPage({
  params,
}: SurveyResultsPageProps) {
  const supabase = await createClient()
  const { data: survey, error } = await supabase
    .from("surveys")
    .select(
      `
      *,
      questions (
        id,
        question_text,
        question_type,
        options,
        order_index,
        question_responses (
          question_id,
          answer_text,
          answer_data,
          file_url
        )
      ),
      survey_responses (
        id,
        started_at,
        completed_at
      )
    `
    )
    .eq("id", params.id)
    .single()

  if (error) {
    // Differentiate between a survey that doesn't exist and other errors.
    if (error.code === "PGRST116") {
      notFound()
    }
    // For other errors, you might want to show a generic error page
    // or log the error, but for now, we'll treat them as not found too.
    console.error("Error fetching survey:", error)
    notFound()
  }

  if (!survey) {
    notFound()
  }

  return <SurveyResults survey={survey} />
}