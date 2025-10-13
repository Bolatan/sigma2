import { createClient } from "@/lib/supabase/server"
import { notFound } from "next/navigation"
import { SurveyResults } from "@/components/survey-results"

interface SurveyResultsPageProps {
  params: { id: string }
}

export default async function SurveyResultsPage({
  params,
}: SurveyResultsPageProps) {
  const supabase = createClient()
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
        order_index
      ),
      survey_responses (
        id,
        started_at,
        completed_at,
        question_responses (
          question_id,
          answer_text,
          answer_data
        )
      )
    `
    )
    .eq("id", params.id)
    .single()

  if (error || !survey) {
    notFound()
  }

  return <SurveyResults survey={survey} />
}