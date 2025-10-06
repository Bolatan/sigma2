import { ClientSurveyList } from "@/components/client-survey-list"
import { createClient } from "@/lib/supabase/server"
import { cookies } from "next/headers"
import { redirect } from "next/navigation"

export default async function ClientDashboardPage() {
  const cookieStore = cookies()
  const supabase = createClient(cookieStore)

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect("/auth/login")
  }

  const { data: profile } = await supabase.from("profiles").select("full_name").eq("id", user.id).single()

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Welcome, {profile?.full_name || "Client"}!</h1>
        <p className="text-muted-foreground">
          This is your personal dashboard. Here you can find all the surveys that have been assigned to you.
        </p>
      </div>
      <ClientSurveyList />
    </div>
  )
}