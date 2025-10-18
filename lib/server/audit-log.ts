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
      const supabase = await createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      userIdToLog = user ? user.email ?? user.id : "unknown";
    }

    const supabaseAdmin = createServiceRoleClient();
    if (!supabaseAdmin) {
      console.warn(
        "Skipping user action log because Supabase service role client is not available."
      );
      return;
    }
    const { error } = await supabaseAdmin.from("audit_log").insert({
      email: userIdToLog,
      action,
      details,
    });

    if (error) {
      // The audit_log table might not exist in all environments (e.g., local dev without migrations)
      if (error.code === "42P01") {
        // relation "audit_log" does not exist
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
