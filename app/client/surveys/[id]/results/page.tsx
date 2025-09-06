import { createSupabaseServerClient } from "@/lib/supabase/server"
import { notFound, redirect } from "next/navigation"
import { SurveyResults } from "@/components/survey-results"

interface SurveyResultsPageProps {
  params: Promise<{ id: string }>
}

export default async function SurveyResultsPage({ params }: SurveyResultsPageProps) {
  const { id } = await params
  const supabase = createSupabaseServerClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    redirect("/auth/login")
  }

  // Verify client has access to this survey
  const { data: survey, error } = await supabase
    .from("surveys")
    .select(`
      id,
      title,
      description,
      status,
      created_at,
      team_id,
      questions (
        id,
        question_text,
        question_type,
        options,
        order_index
      ),
      survey_responses (
        id,
        created_at,
        completed_at,
        question_responses (
          question_id,
          answer_text,
          answer_data
        )
      )
    `)
    .eq("id", id)
    .or(`created_by.eq.${user.id},team_id.is.not.null`)
    .single()

  if (error || !survey) {
    notFound()
  }

  return <SurveyResults survey={survey} />
}
