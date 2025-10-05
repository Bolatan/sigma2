import { cookies } from "next/headers"
import { createClient } from "@/lib/supabase/server"
import { notFound, redirect } from "next/navigation"
import { SurveyBuilder } from "@/components/survey-builder"

interface SurveyEditPageProps {
  params: Promise<{ id: string }>
}

export default async function SurveyEditPage({ params }: SurveyEditPageProps) {
  const cookieStore = cookies()
  const supabase = createClient(cookieStore)

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect("/auth/login")
  }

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
        required,
        settings,
        order_index
      )
    `
    )
    .eq("id", params.id)
    .single()

  if (error || !survey) {
    notFound()
  }

  // Sort questions by order_index before passing to the builder
  const sortedQuestions = survey.questions?.sort((a, b) => a.order_index - b.order_index) || []
  const surveyWithSortedQuestions = { ...survey, questions: sortedQuestions }

  return <SurveyBuilder initialData={surveyWithSortedQuestions} />
}
