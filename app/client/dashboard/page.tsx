import { ClientSurveyList } from "@/components/client-survey-list"
import { createClient } from "@/lib/supabase/server"
import { redirect } from "next/navigation"

export default async function ClientDashboardPage() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect("/auth/login")
  }

  const { data: profile } = await supabase.from("profiles").select("full_name, company_id").eq("id", user.id).single()

  let companyName = null
  if (profile?.company_id) {
    const { data: company } = await supabase
      .from("companies")
      .select("name")
      .eq("id", profile.company_id)
      .single()
    companyName = company?.name
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">
          Welcome, {profile?.full_name || "Client"}!
          {companyName && <span className="text-xl font-medium text-muted-foreground"> ({companyName})</span>}
        </h1>
        <p className="text-muted-foreground">
          This is your personal dashboard. Here you can find all the surveys that have been assigned to you.
        </p>
      </div>
      <ClientSurveyList />
    </div>
  )
}