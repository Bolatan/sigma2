"use server"

import { createClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"

interface Question {
  id: any
  survey_id: string
  question_text: string
  question_type: string
  options: string[]
  required: boolean
  settings: Record<string, any>
  order_index: number
}

export async function updateQuestion(question: Question) {
  const supabase = createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return { success: false, message: "Not authenticated." }
  }

  // Ensure the question has a survey_id
  if (!question.survey_id) {
    return { success: false, message: "Survey ID is required to save a question." }
  }

  // Upsert the question
  // If the ID is a temporary string (like `q_1629...`), it will be ignored by Supabase
  // and a new row will be created with a new ID. If it's a real ID, it will update.
  const questionToSave = {
    ...question,
    id: typeof question.id === 'string' && question.id.startsWith('q_') ? undefined : question.id,
  }

  const { data, error } = await supabase
    .from("questions")
    .upsert(questionToSave)
    .select()
    .single()

  if (error) {
    console.error("Error updating question:", error)
    return { success: false, message: `Failed to save question: ${error.message}` }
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