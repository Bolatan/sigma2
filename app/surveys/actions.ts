"use server"

import { createClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"
import { z } from "zod"

export async function uploadFile(formData: FormData): Promise<{ success: boolean; file_url?: string; error?: any }> {
  const supabase = createClient()
  const file = formData.get("file") as File

  if (!file) {
    return { success: false, error: "No file provided" }
  }

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { success: false, error: "Not authenticated" }
  }

  const fileExtension = file.name.split(".").pop()
  const fileName = `${user.id}/${Date.now()}.${fileExtension}`
  const bucketName = "file-uploads"

  const { data, error } = await supabase.storage.from(bucketName).upload(fileName, file)

  if (error) {
    console.error("Error uploading file:", error)
    return { success: false, error }
  }

  const {
    data: { publicUrl },
  } = supabase.storage.from(bucketName).getPublicUrl(data.path)

  return { success: true, file_url: publicUrl }
}

export async function submitSurveyResponse(
  surveyId: string,
  responses: Record<string, any>,
  respondentData: Record<string, any>,
): Promise<{ success: boolean; error?: any; data?: any }> {
  const supabase = createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  // 1. Create a survey_response record
  const { data: surveyResponse, error: surveyResponseError } = await supabase
    .from("survey_responses")
    .insert({
      survey_id: surveyId,
      respondent_email: user?.email, // Or from responses if there's an email question
      respondent_data: respondentData,
    })
    .select()
    .single()

  if (surveyResponseError) {
    console.error("Error creating survey response:", surveyResponseError)
    return { success: false, error: surveyResponseError }
  }

  revalidatePath(`/surveys/${surveyId}`)
  return { success: true, message: "Survey response submitted successfully.", data: surveyResponse }
}