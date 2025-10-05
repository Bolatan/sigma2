"use server";

import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";

export async function getAnalytics() {
  const cookieStore = cookies();
  const supabase = createClient(cookieStore);


  const { data, error } = await supabase.rpc("get_analytics_data", {
    time_range_days: 30,
    selected_survey_ids: null,
  });

  if (error) {
    console.error("Error fetching analytics:", error);
    return null;
  }

  return data;
}