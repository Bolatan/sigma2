"use server"

import { createClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"
import { z } from "zod"

export async function uploadFile(formData: FormData): Promise<{ success: boolean; file_url?: string; error?: string }> {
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
    return { success: false, error: error.message }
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

  const userId = respondentData?.user_id || user?.id

  if (!userId) {
    return { success: false, error: "User ID is missing. Cannot submit response." }
  }

  // 1. Create a survey_response record
  const { data: surveyResponse, error: surveyResponseError } = await supabase
    .from("survey_responses")
    .insert({
      survey_id: surveyId,
      user_id: userId,
      respondent_email: user?.email, // This might need adjustment for offline
      respondent_data: respondentData,
    })
    .select()
    .single()

  if (surveyResponseError) {
    console.error("Error creating survey response:", surveyResponseError)
    return { success: false, error: surveyResponseError }
  }

  // 2. Get all questions for the survey to know their types
  const { data: questions, error: questionsError } = await supabase
    .from("questions")
    .select("id, question_type")
    .eq("survey_id", surveyId)

  if (questionsError) {
    console.error("Error fetching questions:", questionsError)
    return { success: false, error: questionsError }
  }

  const questionsMap = new Map(questions.map((q) => [q.id, q.question_type]))

  // 3. Prepare question_responses records
  const questionResponsesToInsert = Object.entries(responses).map(([questionId, answer]) => {
    const questionType = questionsMap.get(questionId)
    const record: any = {
      survey_response_id: surveyResponse.id,
      question_id: questionId,
    }

    if (questionType === "picture_upload" || questionType === "video_upload") {
      record.file_url = answer
    } else if (typeof answer === "string") {
      record.answer_text = answer
    } else if (answer) {
      record.answer_data = answer
    }
    return record
  })

  // 4. Insert question_responses
  if (questionResponsesToInsert.length > 0) {
    const { error: questionResponsesError } = await supabase.from("question_responses").insert(questionResponsesToInsert)

    if (questionResponsesError) {
      console.error("Error inserting question responses:", questionResponsesError)
      return { success: false, error: questionResponsesError }
    }
  }

  revalidatePath(`/surveys/${surveyId}`)
  // Assuming a results page exists
  revalidatePath(`/surveys/${surveyId}/results`)

  return { success: true, data: surveyResponse }
}

export async function getSurvey(surveyId: string) {
  const supabase = createClient()
  const { data: survey, error } = await supabase.from("surveys").select("*, questions(*)").eq("id", surveyId).single()

  if (error) {
    console.error("Error fetching survey:", error)
    return null
  }

  return survey
}