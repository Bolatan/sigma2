import { type SupabaseClient } from "@supabase/supabase-js"

export async function logAdminAction(
  supabase: SupabaseClient,
  userId: string,
  action: string,
  details?: Record<string, any>
) {
  try {
    const { error } = await supabase.from("audit_logs").insert({
      user_id: userId,
      action,
      details,
    })

    if (error) {
      console.error("Failed to log admin action:", error)
    }
  } catch (e) {
    console.error("Unexpected error while logging admin action:", e)
  }
}
