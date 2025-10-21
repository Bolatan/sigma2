import { serve } from "https-deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https-esm.sh/@supabase/supabase-js@2";

const supabaseUrl = Deno.env.get("SUPABASE_URL");
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

if (!supabaseUrl || !serviceRoleKey) {
  console.error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  Deno.exit(1);
}

const supabase = createClient(supabaseUrl, serviceRoleKey);

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    // Generate realistic-looking system health data
    const updatedSystemHealth = {
      id: 1,
      status: Math.random() < 0.9 ? "healthy" : "warning",
      uptime: `${(99.9 - Math.random() * 0.5).toFixed(2)}%`,
      responseTime: `${Math.floor(120 + Math.random() * 60)}ms`,
      activeUsers: 1500 + Math.floor(Math.random() * 500 - 250),
      totalRequests: 45000 + Math.floor(Math.random() * 2000),
      errorRate: `${(0.02 + Math.random() * 0.03).toFixed(3)}%`,
      cpuUsage: Math.floor(50 + Math.random() * 15),
      memoryUsage: Math.floor(60 + Math.random() * 10),
      diskUsage: 70, // Assuming disk usage is stable
      dbConnections: Math.floor(25 + Math.random() * 10),
      updated_at: new Date().toISOString(),
    };

    const { error: systemHealthError } = await supabase
      .from("system_health_metrics")
      .update(updatedSystemHealth)
      .eq("id", 1);

    if (systemHealthError) {
      throw new Error(`Error updating system health: ${systemHealthError.message}`);
    }

    // Generate realistic-looking service health data
    const services = [
      { id: 1, name: "Web Server" },
      { id: 2, name: "Database" },
      { id: 3, name: "Email Service" },
      { id: 4, name: "File Storage" },
    ];

    for (const service of services) {
      const updatedServiceHealth = {
        status: Math.random() < 0.95 ? "healthy" : "error",
        uptime: `${(99.9 - Math.random() * 0.2).toFixed(2)}%`,
        responseTime: `${Math.floor(80 + Math.random() * 70)}ms`,
        updated_at: new Date().toISOString(),
      };
      const { error: serviceHealthError } = await supabase
        .from("service_health_metrics")
        .update(updatedServiceHealth)
        .eq("id", service.id);

      if (serviceHealthError) {
        console.error(`Error updating service ${service.name}:`, serviceHealthError.message);
      }
    }

    return new Response(JSON.stringify({ message: "System health updated successfully" }), {
      headers: { "Content-Type": "application/json", ...corsHeaders },
      status: 200,
    });
  } catch (err) {
    return new Response(String(err?.message ?? err), { status: 500, headers: corsHeaders });
  }
});
