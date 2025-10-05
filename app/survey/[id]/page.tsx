import { cookies } from "next/headers"
import { createClient } from "@/lib/supabase/server"
import { notFound } from "next/navigation"
import { SurveyTaker } from "@/components/survey-taker"

interface SurveyPageProps {
  params: Promise<{ id: string }>
}

export default async function SurveyPage({ params }: SurveyPageProps) {
  const { id } = await params
  const cookieStore = cookies()
  const supabase = createClient(cookieStore)

  // Fetch survey data without authentication (public access)
  const { data: survey, error } = await supabase
    .from("surveys")
    .select(`
      id,
      title,
      description,
      status,
      settings,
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

  return <SurveyTaker survey={{ ...survey, questions: sortedQuestions }} />
}
