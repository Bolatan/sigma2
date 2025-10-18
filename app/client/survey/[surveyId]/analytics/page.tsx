import { ClientSurveyAnalytics } from "@/components/client-survey-analytics"
import { createClient } from "@/lib/supabase/server"
import { redirect } from "next/navigation"

export default async function ClientSurveyAnalyticsPage({ params }: { params: { surveyId: string } }) {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect("/auth/login")
  }

  return (
    <div className="space-y-6">
      <ClientSurveyAnalytics surveyId={params.surveyId} />
    </div>
  )
}