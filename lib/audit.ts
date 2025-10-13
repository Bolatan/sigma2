import { createClient, createServiceRoleClient } from "./supabase/server"

export async function logAdminAction(
  action: string,
  details?: Record<string, any>
) {
  try {
    // Use the standard client to get the user from the session
    const supabase = createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      console.warn("Cannot log admin action: no user authenticated.")
      return
    }

    // The user_id in audit_log is a foreign key to the profiles table,
    // so we need to fetch the profile_id for the current user.
    const supabaseAdmin = createServiceRoleClient()
    const { data: profile, error: profileError } = await supabaseAdmin
      .from("profiles")
      .select("id")
      .eq("user_id", user.id)
      .single()

    if (profileError || !profile) {
      console.error(
        `Failed to find profile for user ${user.id}:`,
        profileError
      )
      return
    }

    // Use the service role client to insert into the audit_log table
    const { error } = await supabaseAdmin.from("audit_log").insert({
      user_id: profile.id, // Use the profile ID
      action,
      details,
    })

    if (error) {
      // The audit_log table might not exist, so we should handle this gracefully
      if (error.code === 'PGRST205') {
        console.warn(`Skipping admin action log because the 'audit_log' table was not found.
Did you forget to run the database migrations?`)
      } else {
        console.error("Failed to log admin action:", error)
      }
    }
  } catch (e) {
    console.error("Unexpected error while logging admin action:", e)
  }
}
