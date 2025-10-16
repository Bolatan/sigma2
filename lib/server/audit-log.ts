import { createClient, createServiceRoleClient } from "@/lib/supabase/server";

export async function logUserAction(
  action: string,
  details?: Record<string, any>
) {
  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const userIdToLog = user ? user.email ?? user.id : null;

    const supabaseAdmin = createServiceRoleClient();
    const { error } = await supabaseAdmin.from("audit_log").insert({
      user_id: userIdToLog,
      action,
      details,
    });

    if (error) {
      if (error.code === "PGRST205") {
        console.warn(
          `Skipping user action log because the 'audit_log' table was not found.`
        );
      } else {
        console.error("Failed to log user action:", error);
      }
    }
  } catch (e) {
    console.error("Unexpected error while logging user action:", e);
  }
}
