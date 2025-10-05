import { cookies } from "next/headers"
import { createClient } from "@/lib/supabase/server"
import { redirect } from "next/navigation"
import { SurveyBuilder } from "@/components/survey-builder"

export default async function CreateSurveyPage() {
  const cookieStore = cookies()
  const supabase = createClient(cookieStore)
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect("/auth/login")
  }

  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).single()

  if (profile?.role !== "agent" && profile?.role !== "admin") {
    redirect("/auth/login")
  }

  return <SurveyBuilder />
}
