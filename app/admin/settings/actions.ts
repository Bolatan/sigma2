"use server"

import { cookies } from "next/headers"
import { createClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"
import { z } from "zod"
import { logAdminAction } from "@/lib/audit"

const SettingsSchema = z.object({
  site_title: z.string().min(1, "Site title is required."),
  allow_registration: z.enum(['true', 'false']).transform(v => v === 'true'),
  logo_url: z.string().url().optional(),
  primary_color: z.string().optional(),
})

export async function getSettings() {
  const cookieStore = cookies()
  const supabase = createClient(cookieStore)

  const { data, error } = await supabase.from("settings").select("key, value")

  if (error) {
    console.error("Error fetching settings:", error)
    return {}
  }

  // Convert array of {key, value} to a single object
  const settings = data.reduce((acc, { key, value }) => {
    acc[key] = value
    return acc
  }, {} as Record<string, any>)

  return settings
}

export async function updateSettings(formData: FormData) {
  const cookieStore = cookies()
  const supabase = createClient(cookieStore)


  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { success: false, message: "Not authenticated." }

  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).single()
  if (profile?.role !== "admin") return { success: false, message: "Not authorized." }

  const rawData = Object.fromEntries(formData.entries())
  const validated = SettingsSchema.safeParse(rawData)

  if (!validated.success) {
    return { success: false, message: "Invalid data provided." }
  }

  const settingsToUpdate = Object.entries(validated.data).map(([key, value]) => ({
    key,
    value,
  }));

  const { error } = await supabase.from('settings').upsert(settingsToUpdate);

  if (error) {
    console.error('Error updating settings:', error);
    return { success: false, message: `Failed to update settings: ${error.message}` };
  }

  await logAdminAction(user.id, "update_settings", { updatedSettings: validated.data })
  revalidatePath("/admin")
  return { success: true, message: "Settings updated successfully." }
}