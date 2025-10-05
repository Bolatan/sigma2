"use server"

import { cookies } from "next/headers"
import { createClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"
import { logAdminAction } from "@/lib/audit"

export async function deleteSurvey(surveyId: string) {
  const cookieStore = cookies()
  const supabase = createClient(cookieStore)

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { success: false, message: "Not authenticated." }

  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).single()
  if (profile?.role !== "admin") return { success: false, message: "Not authorized." }

  if (!surveyId) return { success: false, message: "Survey ID is required." }

  const { error } = await supabase.from("surveys").delete().eq("id", surveyId)

  if (error) {
    return { success: false, message: `Failed to delete survey: ${error.message}` }
  }

  await logAdminAction(user.id, "delete_survey", { surveyId })
  revalidatePath("/admin")
  return { success: true, message: "Survey deleted successfully." }
}
