"use server"

import { createClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"
import { z } from "zod"

export async function uploadFile(formData: FormData): Promise<{ success: boolean; url?: string; error?: any }> {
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
  const bucketName = "survey-uploads"

  const { data, error } = await supabase.storage.from(bucketName).upload(fileName, file)

  if (error) {
    console.error("Error uploading file:", error)
    return { success: false, error }
  }

  const {
    data: { publicUrl },
  } = supabase.storage.from(bucketName).getPublicUrl(data.path)

  return { success: true, url: publicUrl }
}

export async function submitSurveyResponse(
  surveyId: string,
  responses: Record<string, any>,
  respondentData: Record<string, any>,
): Promise<{ success: boolean; error?: any }> {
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

  revalidatePath(`/surveys/${question.survey_id}/edit`)
  return { success: true, message: "Question saved successfully.", data }
}

export async function uploadFile(formData: FormData) {
  const supabase = createClient()
  const file = formData.get("file") as File

  if (!file) {
    return { error: "No file provided to upload." }
  }

  // Create a unique path for the file to avoid name conflicts
  const filePath = `public/${Date.now()}-${file.name}`

  const { data, error } = await supabase.storage
    .from("file-uploads") // This bucket must exist in your Supabase project
    .upload(filePath, file)

  if (error) {
    console.error("Error uploading file:", error)
    return { error: `File upload failed: ${error.message}` }
  }

  const { data: { publicUrl } } = supabase.storage
    .from("file-uploads")
    .getPublicUrl(data.path)

  return { file_url: publicUrl }
}