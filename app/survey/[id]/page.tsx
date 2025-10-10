import { createClient } from "@/lib/supabase/server"
import { notFound } from "next/navigation"
import { SurveyLoader } from "@/components/survey-loader"
import { Survey } from "@/lib/offline-db"

interface SurveyPageProps {
  params: { id: string }
}

export default async function SurveyPage({ params }: SurveyPageProps) {
  const { id } = params
  const supabase = createClient()

  // Fetch survey data without authentication (public access)
  const { data: survey, error } = await supabase
    .from("surveys")
    .select(`
      id,
      title,
      description,
      status,
      settings,
      company_id,
      created_at,
      questions (
        id,
        question_text,
        question_type,
        options,
        required,
        settings,
        order_index
      )
    `)
    .eq("id", id)
    .eq("status", "active")
    .single()

  if (error || !survey) {
    notFound()
  }

  // Sort questions by order_index
  const sortedQuestions = survey.questions?.sort((a, b) => a.order_index - b.order_index) || []

  const surveyData: Survey = {
    ...survey,
    questions: sortedQuestions,
  }

  return <SurveyLoader survey={surveyData} />
}
