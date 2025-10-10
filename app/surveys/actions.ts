"use server"

import { z } from "zod"
import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { Submission } from "@/lib/offline-db"

const questionSchema = z.object({
  id: z.string().optional(),
  survey_id: z.string(),
  label: z.string(),
  question_type: z.string(),
  options: z.array(z.string()).optional(),
  required: z.boolean().optional(),
  page_break: z.boolean().optional(),
})

export async function updateQuestion(formData: FormData) {
  const supabase = createClient()
  const rawData = Object.fromEntries(formData.entries())

  // Type cast options if it's a string
  if (typeof rawData.options === "string" && rawData.options) {
    rawData.options = rawData.options.split(",").map((s) => s.trim())
  } else if (!rawData.options) {
    rawData.options = []
  }

  const validatedData = questionSchema.safeParse(rawData)

  if (!validatedData.success) {
    console.error("Validation Error:", validatedData.error)
    return {
      success: false,
      message: "Invalid data provided.",
      error: validatedData.error.flatten(),
    }
  }

  const { id, survey_id, ...questionData } = validatedData.data

  const { data, error } = await supabase
    .from("questions")
    .update(questionData)
    .eq("id", id!)
    .select()
    .single()

  if (error) {
    console.error("Error updating question:", error)
    return { success: false, message: "Failed to update question." }
  }

  revalidatePath(`/surveys/${survey_id}/edit`)
  return { success: true, message: "Question saved successfully.", data }
}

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

export async function submitSurveyResponse(submission: Submission): Promise<{
  success: boolean
  error?: any
  data?: any
}> {
  const supabase = createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { success: false, error: "User is not authenticated." }
  }

  try {
    // 1. Create the main survey response record
    const { data: surveyResponse, error: surveyResponseError } = await supabase
      .from("survey_responses")
      .insert({
        id: submission.id,
        survey_id: submission.survey_id,
        user_id: user.id,
        created_at: submission.created_at,
        latitude: submission.latitude,
        longitude: submission.longitude,
        audio_recording_url: submission.audio_recording_url,
        synced_at: new Date().toISOString(),
      })
      .select("id")
      .single()

    if (surveyResponseError) {
      console.error("Error creating survey response:", surveyResponseError)
      throw new Error(`Failed to create survey response: ${surveyResponseError.message}`)
    }

    const surveyResponseId = surveyResponse.id
    const questionResponses = []

    for (const questionId in submission.responses) {
      const answer = submission.responses[questionId]

      // Skip if the answer is null or undefined
      if (answer === null || answer === undefined) continue

      const response: any = {
        survey_response_id: surveyResponseId,
        question_id: questionId,
        text_answer: null,
        numeric_answer: null,
        boolean_answer: null,
        file_url: null,
      }

      if (typeof answer === "string") {
        // Check if the string is a URL from Supabase Storage
        if (answer.startsWith(process.env.NEXT_PUBLIC_SUPABASE_URL!)) {
          response.file_url = answer
        } else {
          response.text_answer = answer
        }
      } else if (typeof answer === "number") {
        response.numeric_answer = answer
      } else if (typeof answer === "boolean") {
        response.boolean_answer = answer
      } else if (Array.isArray(answer)) {
        response.text_answer = JSON.stringify(answer)
      }

      questionResponses.push(response)
    }

    if (questionResponses.length > 0) {
      const { error: questionResponsesError } = await supabase.from("question_responses").insert(questionResponses)

      if (questionResponsesError) {
        console.error("Error inserting question responses:", questionResponsesError)
        throw new Error(`Failed to insert question responses: ${questionResponsesError.message}`)
      }
    }

    revalidatePath(`/surveys/${submission.survey_id}`)
    revalidatePath("/admin/analytics")

    return {
      success: true,
      data: { surveyResponseId },
    }
  } catch (error) {
    console.error("Survey submission failed:", error)
    return {
      success: false,
      error: error instanceof Error ? error.message : "An unknown error occurred",
    }
  }
}