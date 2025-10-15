import { createClient, createServiceRoleClient } from "./supabase/server"

import { createClient, createServiceRoleClient } from "./supabase/server";

export async function logUserAction(
  action: string,
  details?: Record<string, any>
) {
  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    let userIdToLog: string | null = null;

    if (user) {
      const supabaseAdmin = createServiceRoleClient();
      const { data: profile } = await supabaseAdmin
        .from("profiles")
        .select("id")
        .eq("user_id", user.id)
        .single();
      if (profile) {
        userIdToLog = profile.id;
      }
    }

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
