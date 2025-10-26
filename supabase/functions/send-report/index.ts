import { serve } from "https://deno.land/std@0.224.0/http/server.ts"

// --- CONFIGURATION ---
// This Edge Function emails a **download link** for a generated report using SendGrid.
//
// Requirements:
// 1️⃣ SendGrid account and API key.
// 2️⃣ A verified Single Sender (in SendGrid).
// 3️⃣ Supabase secrets set:
//     - SENDGRID_API_KEY
//     - SENDGRID_FROM_EMAIL
// ----------------------

const SENDGRID_API_KEY = Deno.env.get("SENDGRID_API_KEY")
const SENDGRID_FROM_EMAIL = Deno.env.get("SENDGRID_FROM_EMAIL")
const SENDGRID_API_URL = "https://api.sendgrid.com/v3/mail/send"

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
}

// --- MAIN HANDLER ---
serve(async (req) => {
  console.log("📨 send-report function invoked.")

  // Handle preflight
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders })
  }

  try {
    // --- ENVIRONMENT VALIDATION ---
    if (!SENDGRID_API_KEY || !SENDGRID_FROM_EMAIL) {
      console.error("❌ Missing SendGrid environment variables.")
      return new Response(
        JSON.stringify({
          error:
            "Server configuration error: SENDGRID_API_KEY or SENDGRID_FROM_EMAIL missing.",
        }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 500,
        }
      )
    }

    // --- READ & PARSE REQUEST BODY ---
    const rawBody = await req.text()

    if (!rawBody) {
      console.error("❌ Empty request body.")
      return new Response(
        JSON.stringify({ error: "Request body cannot be empty." }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 400,
        }
      )
    }

    let parsedBody
    try {
      parsedBody = JSON.parse(rawBody)
    } catch (err) {
      console.error("❌ Invalid JSON body:", err.message)
      return new Response(
        JSON.stringify({ error: "Invalid JSON format in request body." }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 400,
        }
      )
    }

    // Support both direct payloads and invoke({ body })
    const { recipients, fileUrl, reportTitle } =
      parsedBody.body || parsedBody

    // --- VALIDATION ---
    if (!recipients || !Array.isArray(recipients) || recipients.length === 0) {
      console.error("❌ Missing recipients array.")
      return new Response(
        JSON.stringify({ error: "Recipients array is required." }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 400,
        }
      )
    }

    if (!fileUrl || !reportTitle) {
      console.error("❌ Missing fileUrl or reportTitle.")
      return new Response(
        JSON.stringify({
          error: "Missing required fields: fileUrl and reportTitle are required.",
        }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 400,
        }
      )
    }

    console.log("✅ Parsed request body:", { recipients, fileUrl, reportTitle })

    // --- COMPOSE EMAIL HTML ---
    const emailHtml = `
      <div style="font-family: Arial, sans-serif; padding: 20px;">
        <h1 style="color: #333;">📊 Your Report is Ready</h1>
        <p>Hello,</p>
        <p>Your report "<strong>${reportTitle}</strong>" was generated at ${new Date().toUTCString()}.</p>
        <p>Click the button below to download your report:</p>
        <a href="${fileUrl}"
           style="background-color:#007bff;color:white;padding:12px 20px;border-radius:6px;text-decoration:none;display:inline-block;">
          🔽 Download Report
        </a>
        <p style="font-size:12px;color:#888;margin-top:20px;">
          If you did not request this report, you can safely ignore this email.
        </p>
      </div>
    `

    // --- SENDGRID PAYLOAD ---
    const sendgridPayload = {
      personalizations: [
        {
          to: recipients.map((email: string) => ({ email })),
        },
      ],
      from: { email: SENDGRID_FROM_EMAIL },
      subject: `Your Report is Ready: ${reportTitle}`,
      content: [
        {
          type: "text/html",
          value: emailHtml,
        },
      ],
    }

    console.log("📤 Sending email via SendGrid...")

    // --- SEND EMAIL ---
    const response = await fetch(SENDGRID_API_URL, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${SENDGRID_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(sendgridPayload),
    })

    if (!response.ok) {
      const errText = await response.text()
      console.error("❌ SendGrid API error:", response.status, errText)

      return new Response(
        JSON.stringify({
          error: `SendGrid request failed (${response.status}). Check function logs.`,
        }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: response.status,
        }
      )
    }

    console.log("✅ Email with download link sent successfully.")
    return new Response(
      JSON.stringify({ message: "Report download link sent successfully." }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 202,
      }
    )
  } catch (err) {
    console.error("💥 Fatal error:", err)
    return new Response(
      JSON.stringify({ error: `Internal Server Error: ${err.message}` }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 500,
      }
    )
  }
})
