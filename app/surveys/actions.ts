"use server"

import { createClient, createServiceRoleClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"
import { z } from "zod"
import { logUserAction } from "@/lib/server/audit-log"

const BUCKET_NAME = "file-uploads"
const MAX_FILE_SIZE_MB = 4.5
const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024

export async function getPresignedUrl(
  fileName: string,
  fileType: string,
  userId: string,
): Promise<{ success: boolean; data?: { presignedUrl: string; publicUrl: string }; error?: string }> {
  const supabase = createServiceRoleClient()
  if (!supabase) {
    return { success: false, error: "Service client not available" }
  }

  const filePath = `${userId}/${Date.now()}-${fileName}`

  const { data, error } = await supabase.storage.from(BUCKET_NAME).createSignedUploadUrl(filePath, {
    upsert: true,
  })

  if (error) {
    console.error("Error creating signed URL:", error)
    return { success: false, error: error.message }
  }

  const {
    data: { publicUrl },
  } = supabase.storage.from(BUCKET_NAME).getPublicUrl(filePath)

  return { success: true, data: { presignedUrl: data.signedUrl, publicUrl } }
}

export async function uploadFile(
  formData: FormData,
): Promise<{ success: boolean; file_url?: string; error?: string; presignedUrl?: string; publicUrl?: string }> {
  const file = formData.get("file") as File
  const source = formData.get("source") as string
  const userIdFromForm = formData.get("user_id") as string

  const isOfflineSync = source === "offline-sync"
  const supabase = isOfflineSync ? createServiceRoleClient() : await createClient()

  if (!supabase) {
    return { success: false, error: "Failed to create Supabase client" }
  }

  if (!file) {
    return { success: false, error: "No file provided" }
  }

  let userId: string | undefined

  if (isOfflineSync) {
    userId = userIdFromForm
  } else {
    const {
      data: { user },
    } = await supabase.auth.getUser()
    userId = user?.id
  }

  if (!userId) {
    return { success: false, error: "User not authenticated" }
  }

  // If file is large, generate a presigned URL for client-side upload
  if (file.size > MAX_FILE_SIZE_BYTES) {
    const result = await getPresignedUrl(file.name, file.type, userId)
    if (result.success && result.data) {
      return {
        success: true,
        presignedUrl: result.data.presignedUrl,
        publicUrl: result.data.publicUrl,
      }
    } else {
      return { success: false, error: result.error || "Failed to get presigned URL" }
    }
  }

  // For smaller files, upload directly from the server
  const filePath = `${userId}/${Date.now()}-${file.name}`
  const { data, error } = await supabase.storage.from(BUCKET_NAME).upload(filePath, file, {
    contentType: file.type,
  })

  if (error) {
    console.error("Direct upload error:", error)
    return { success: false, error: error.message }
  }

  const {
    data: { publicUrl },
  } = supabase.storage.from(BUCKET_NAME).getPublicUrl(data.path)

  await logUserAction("upload_file", {
    file_name: filePath,
    bucket: BUCKET_NAME,
    source: "direct_upload",
  })

  return { success: true, file_url: publicUrl }
}

export async function submitSurveyResponse(
  surveyId: string,
  responses: Record<string, any>,
  respondentData: Record<string, any>,
): Promise<{ success: boolean; error?: any; data?: any }> {
  const isOfflineSync = respondentData?.source === "offline-sync";
  const supabase = isOfflineSync ? createServiceRoleClient() : await createClient();

  if (!supabase) {
    return { success: false, error: "Service client is not available. Check server configuration." };
  }

  let userId: string | undefined;

  if (isOfflineSync) {
    userId = respondentData?.user_id;
  } else {
    const { data: { user } } = await supabase.auth.getUser();
    userId = user?.id;
  }

  if (!userId) {
    return { success: false, error: "User ID is missing. Cannot submit response." };
  }

  // 1. Create a survey_response record
  const { data: surveyResponse, error: surveyResponseError } = await supabase
    .from("survey_responses")
    .insert({
      survey_id: surveyId,
      user_id: userId,
      // For offline, we might not have the email readily available unless stored.
      // Passing user_id is the most critical part for RLS.
      respondent_data: respondentData,
    })
    .select()
    .single();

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
      // To prevent orphaned survey_response records, we could delete the record here.
      // For now, we'll just return the error.
      return { success: false, error: questionResponsesError }
    }
  }

  // 5. Now that we've successfully inserted responses, mark the survey as completed
  const { error: updateError } = await supabase
    .from("survey_responses")
    .update({ completed_at: new Date().toISOString() })
    .eq("id", surveyResponse.id)

  if (updateError) {
    console.error("Error marking survey as complete:", updateError)
    // This is a non-critical error in the sense that the data was submitted,
    // but it will affect analytics. We'll return an error to be safe.
    return { success: false, error: updateError }
  }

  revalidatePath(`/surveys/${surveyId}`)
  revalidatePath(`/surveys/${surveyId}/results`)
  revalidatePath("/admin/analytics") // Revalidate analytics page to reflect new data

  await logUserAction("submit_survey_response", {
    survey_id: surveyId,
    survey_response_id: surveyResponse.id,
    source: respondentData?.source,
  })

  return { success: true, data: surveyResponse }
}

export async function getSurvey(surveyId: string) {
  const supabase = await createClient()
  const { data: survey, error } = await supabase.from("surveys").select("*, questions(*)").eq("id", surveyId).single()

  if (error) {
    console.error("Error fetching survey:", error)
    return null
  }

  return survey
}