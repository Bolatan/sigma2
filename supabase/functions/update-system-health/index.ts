import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";

Deno.serve(async (req) => {
  // This is needed if you're planning to invoke your function from a browser.
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    );

    const newMetrics = {
      status: "healthy",
      uptime: "99.9%",
      responseTime: `${Math.floor(Math.random() * 200) + 50}ms`,
      activeUsers: Math.floor(Math.random() * 1000) + 1000,
      totalRequests: Math.floor(Math.random() * 50000) + 40000,
      errorRate: `${(Math.random() * 0.1).toFixed(2)}%`,
      cpuUsage: Math.floor(Math.random() * 100),
      memoryUsage: Math.floor(Math.random() * 100),
      diskUsage: Math.floor(Math.random() * 100),
      dbConnections: Math.floor(Math.random() * 50),
      updated_at: new Date().toISOString(),
    };

    const { error } = await supabaseClient
      .from("system_health_metrics")
      .update(newMetrics)
      .eq("id", 1);

    if (error) {
      throw error;
    }

    return new Response(JSON.stringify({ message: "System health updated successfully" }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (err) {
    return new Response(String(err?.message ?? err), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});
