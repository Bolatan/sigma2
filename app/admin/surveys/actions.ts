"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { logUserAction } from "@/lib/server/audit-log"

export async function deleteSurvey(surveyId: string) {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { success: false, message: "Not authenticated." }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single()
  if (profile?.role !== "admin")
    return { success: false, message: "Not authorized." }

  if (!surveyId) return { success: false, message: "Survey ID is required." }

  const { error } = await supabase.from("surveys").delete().eq("id", surveyId)

  if (error) {
    return {
      success: false,
      message: `Failed to delete survey: ${error.message}`,
    }
  }

  await logUserAction("delete_survey", { surveyId })
  revalidatePath("/admin")
  return { success: true, message: "Survey deleted successfully." }
}

export async function saveSurvey(
  surveyData: {
    id?: string
    title: string
    description: string
    status: "draft" | "active"
    project_id: string | null
    team_id: string | null
  },
  questions: any[]
) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { success: false, message: "Not authenticated" }
  }

  let surveyId = surveyData.id

  try {
    if (surveyId) {
      // Update existing survey
      const { data: updatedSurvey, error: surveyUpdateError } = await supabase
        .from("surveys")
        .update({
          title: surveyData.title,
          description: surveyData.description,
          status: surveyData.status,
          project_id: surveyData.project_id,
          team_id: surveyData.team_id,
        })
        .eq("id", surveyId)
        .select("id")
        .single()

      if (surveyUpdateError) throw surveyUpdateError
      surveyId = updatedSurvey.id

      // For simplicity, overwrite questions
      const { error: deleteError } = await supabase
        .from("questions")
        .delete()
        .eq("survey_id", surveyId)
      if (deleteError) throw deleteError

      await logUserAction("update_survey", {
        survey_id: surveyId,
        title: surveyData.title,
        status: surveyData.status,
      })
    } else {
      // Create new survey
      const { data: newSurvey, error: surveyInsertError } = await supabase
        .from("surveys")
        .insert({
          title: surveyData.title,
          description: surveyData.description,
          status: surveyData.status,
          project_id: surveyData.project_id,
          team_id: surveyData.team_id,
          agent_id: user.id,
          created_by: user.id,
        })
        .select("id")
        .single()

      if (surveyInsertError) throw surveyInsertError
      surveyId = newSurvey.id

      await logUserAction("create_survey", {
        survey_id: surveyId,
        title: surveyData.title,
        status: surveyData.status,
      })
    }

    // Insert questions
    if (questions.length > 0) {
      const questionsToInsert = questions.map((q, index) => ({
        survey_id: surveyId,
        question_text: q.question_text,
        question_type: q.question_type,
        options: q.options,
        required: q.required,
        settings: q.settings,
        order_index: index,
      }))

      const { error: questionsError } = await supabase
        .from("questions")
        .insert(questionsToInsert)
      if (questionsError) throw questionsError
    }

    revalidatePath("/admin")
    revalidatePath(`/surveys/${surveyId}/edit`)

    return { success: true, surveyId }
  } catch (error: any) {
    console.error("Error saving survey:", error)
    return { success: false, message: error.message }
  }
}

export async function updateQuestion(questionId: string, updates: any) {
  const supabase = await createClient()
  const { error } = await supabase
    .from("questions")
    .update(updates)
    .eq("id", questionId)

  if (error) {
    return { success: false, message: error.message }
  }

  await logUserAction("update_question", {
    question_id: questionId,
    updates,
  })

  revalidatePath("/admin/surveys") // Or a more specific path
  return { success: true }
}

export async function saveReportConfiguration(
  companyId: string,
  reportType: string,
  sections: any
) {
  const supabase = await createClient()
  const { error } = await supabase
    .from("report_configurations")
    .upsert(
      {
        company_id: companyId,
        report_type: reportType,
        sections: sections,
      },
      { onConflict: "company_id, report_type" }
    )

  if (error) {
    return { success: false, message: error.message }
  }

  await logUserAction("save_report_configuration", {
    company_id: companyId,
    report_type: reportType,
  })

  revalidatePath("/admin/reports")
  return { success: true }
}
