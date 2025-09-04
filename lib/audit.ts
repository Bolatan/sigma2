import { createSupabaseServiceRoleClient } from "./supabase/server"

export async function logAdminAction(
  userId: string,
  action: string,
  details?: Record<string, any>
) {
  try {
    const supabase = createSupabaseServiceRoleClient()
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
