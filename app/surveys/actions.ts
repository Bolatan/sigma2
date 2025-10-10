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

  revalidatePath(`/surveys/${question.survey_id}/edit`)
  return { success: true, message: "Question saved successfully.", data }
  revalidatePath(`/surveys/${surveyId}`)
  return { success: true, message: "Survey response submitted successfully.", data: surveyResponse }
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

  return { success: true }
}