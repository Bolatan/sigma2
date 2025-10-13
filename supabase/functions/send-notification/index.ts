import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"

// IMPORTANT: This Edge Function uses Resend (resend.com) to send emails.
// 1. You need to create a Resend account and get an API key.
// 2. Set the RESEND_API_KEY as an environment variable in your Supabase project settings.
// 3. The 'from' email address below ('onboarding@resend.dev') is a placeholder.
//    You MUST replace it with an email address from a domain you have verified with Resend.

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY")
const RESEND_FROM_EMAIL = Deno.env.get("RESEND_FROM_EMAIL")
const RESEND_API_URL = "https://api.resend.com/emails"

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
}

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders })
  }

  try {
    const { surveyId, agentId } = await req.json()

    if (!surveyId || !agentId) {
      return new Response(JSON.stringify({ error: "surveyId and agentId are required" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 400,
      })
    }

    // Create a Supabase client with the service role key to bypass RLS
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    )

    // 1. Fetch survey details
    const { data: survey, error: surveyError } = await supabaseAdmin
      .from("surveys")
      .select("title")
      .eq("id", surveyId)
      .single()

    if (surveyError) throw surveyError
    if (!survey) {
      return new Response(JSON.stringify({ error: "Survey not found" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 404,
      })
    }

    // 2. Fetch agent details
    const { data: agent, error: agentError } = await supabaseAdmin
      .from("profiles")
      .select("email, full_name")
      .eq("id", agentId)
      .single()

    if (agentError) throw agentError
    if (!agent) {
      return new Response(JSON.stringify({ error: "Agent not found" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 404,
      })
    }

    // 3. Send email using Resend
    const emailHtml = `<div>
      <h1>New Survey Assigned</h1>
      <p>Hello ${agent.full_name || "Agent"},</p>
      <p>A new survey titled "<strong>${survey.title}</strong>" has been assigned to you.</p>
      <p>Please log in to your dashboard to view the details.</p>
    </div>`

    if (!RESEND_API_KEY) {
      throw new Error("RESEND_API_KEY is not set. Email notification cannot be sent.")
    }

    if (!RESEND_FROM_EMAIL) {
      throw new Error("RESEND_FROM_EMAIL is not set. Email notification cannot be sent.")
    }

    const resendResponse = await fetch(RESEND_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${RESEND_API_KEY}`,
      },
      body: JSON.stringify({
        from: RESEND_FROM_EMAIL,
        to: agent.email,
        subject: `New Survey Assigned: ${survey.title}`,
        html: emailHtml,
      }),
    })

    if (!resendResponse.ok) {
      const errorBody = await resendResponse.json()
      console.error("Failed to send email:", errorBody)
      throw new Error(`Failed to send email: ${errorBody.message}`)
    }

    return new Response(JSON.stringify({ message: "Notification sent successfully." }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    })
  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    })
  }
})