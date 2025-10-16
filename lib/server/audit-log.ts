import { createClient, createServiceRoleClient } from "@/lib/supabase/server";

export async function logUserAction(
  action: string,
  details?: Record<string, any>,
  identifiers?: { userId?: string; userEmail?: string }
) {
  try {
    let userIdToLog: string | null = null;

    if (identifiers?.userEmail) {
      userIdToLog = identifiers.userEmail;
    } else if (identifiers?.userId) {
      userIdToLog = identifiers.userId;
    } else {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      userIdToLog = user ? user.email ?? user.id : null;
    }

    const supabaseAdmin = createServiceRoleClient();
    if (!supabaseAdmin) {
      console.warn(
        "Skipping user action log because Supabase service role client is not available."
      );
      return;
    }

    const { error } = await supabaseAdmin.from("audit_log").insert({
      user_id: userIdToLog ?? "unknown user",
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
