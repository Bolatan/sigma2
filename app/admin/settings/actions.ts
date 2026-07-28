"use server";

import { createClient, createServiceRoleClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { logUserAction } from "@/lib/server/audit-log";

export async function getSettings() {
  // During the build process, env variables might be placeholders or not fully active/accessible.
  // This guard prevents fetch errors by returning null if we are in the production build phase.
  if (process.env.NEXT_PHASE === "phase-production-build") {
    return null;
  }

  // During the build process, env variables might be placeholders.
  // This guard prevents fetch errors by returning null if the service key isn't a real one.
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY === "your-service-role-key") {
    return null;
  }

  // Use the service role client for fetching global settings to avoid dynamic rendering issues during build.
  const supabase = createServiceRoleClient();
  const { data, error } = await supabase.from("settings").select("key, value");

  if (error) {
    console.error("Error fetching settings:", error);
    return null;
  }

  const settings = data.reduce((acc, { key, value }) => {
    acc[key] = value;
    return acc;
  }, {} as { [key: string]: any });

  return settings;
}

export async function updateSettings(
  formData: FormData
): Promise<{ success: boolean; message: string }> {
  const supabase = createClient();

  const updates = Array.from(formData.entries()).map(([key, value]) => ({
    key,
    value: value === "true" ? true : value === "false" ? false : value,
  }));

  try {
    for (const { key, value } of updates) {
      const { error } = await supabase
        .from("settings")
        .update({ value: value })
        .eq("key", key);
      if (error) throw error;
    }

    revalidatePath("/", "layout");
    await logUserAction("update_settings", {
      updated_keys: updates.map((u) => u.key),
    });
    return { success: true, message: "Settings updated successfully." };
  } catch (error) {
    console.error("Error updating settings:", error);
    return {
      success: false,
      message:
        error instanceof Error ? error.message : "An unknown error occurred.",
    };
  }
}


export async function getReportConfiguration(companyId: string): Promise<{ sections:string[] } | null> {
  if (!companyId) return null;
  const supabase = createClient();
  const { data, error } = await supabase
    .from("report_configurations")
    .select("sections")
    .eq("company_id", companyId)
    .single();

  if (error) {
    // Don't throw, just return null if not found
    console.error("Error fetching report config:", error.message);
    return null;
  }
  return data;
}

export async function saveReportConfiguration(
  companyId: string,
  sections: string[]
): Promise<{ success: boolean; error?: string }> {
  try {
    const supabase = createClient();

    // Validate user is admin
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw new Error("Authentication required.");

    const { data: adminCheck, error: adminCheckError } = await supabase.rpc("is_admin", { user_id: user.id });
    if (adminCheckError || !adminCheck) {
      throw new Error("Permission denied. Admin access required.");
    }

    if (!companyId || !sections) {
      throw new Error("Company ID and sections are required.");
    }

    const { error } = await supabase.from("report_configurations").upsert(
      {
        company_id: companyId,
        sections: sections,
      },
      { onConflict: "company_id" }
    );

    if (error) {
      throw new Error(`Failed to save configuration: ${error.message}`);
    }

    revalidatePath("/admin/settings/reports");
    await logUserAction("save_report_configuration", {
      company_id: companyId,
    });
    return { success: true };
  } catch (error) {
    console.error("Error in saveReportConfiguration:", error);
    return { success: false, error: error instanceof Error ? error.message : "An unknown error occurred." };
  }
}