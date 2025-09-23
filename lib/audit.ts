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
      // The audit_logs table might not exist, so we should handle this gracefully
      if (error.code === 'PGRST205') {
        console.warn(`Skipping admin action log because the 'audit_logs' table was not found.
Did you forget to run the database migrations?`)
      } else {
        console.error("Failed to log admin action:", error)
      }
    }
  } catch (e) {
    console.error("Unexpected error while logging admin action:", e)
  }
}
