import { serve } from "https://deno.land/std@0.224.0/http/server.ts"

// === CONFIGURATION ===
const SENDGRID_API_KEY = Deno.env.get("SENDGRID_API_KEY")
const SENDGRID_FROM_EMAIL = Deno.env.get("SENDGRID_FROM_EMAIL")
const SENDGRID_API_URL = "https://api.sendgrid.com/v3/mail/send"

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
}

// === MAIN FUNCTION ===
serve(async (req) => {
  console.log("send-report function invoked to send a download link.")

  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders })
  }

  try {
    // Check environment vars
    if (!SENDGRID_API_KEY || !SENDGRID_FROM_EMAIL) {
      console.error("Missing SendGrid configuration.")
      return new Response(
        JSON.stringify({
          error: "Server misconfigured. SENDGRID_API_KEY or SENDGRID_FROM_EMAIL missing.",
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 500 },
      )
    }

    const requestBody = await req.text()
    if (!requestBody) {
      console.error("Empty request body.")
      return new Response(
        JSON.stringify({ error: "Request body cannot be empty." }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 400 },
      )
    }

    let parsedBody
    try {
      parsedBody = JSON.parse(requestBody)
    } catch (err) {
      console.error("Invalid JSON:", err.message)
      return new Response(
        JSON.stringify({ error: "Invalid JSON in request body." }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 400 },
      )
    }

    // === Robust payload extraction ===
    const payload = parsedBody?.body ?? parsedBody
    const { recipients, fileUrl, reportTitle } = payload

    console.log("Incoming payload:", { recipients, fileUrl, reportTitle })

    // === Validation ===
    if (!recipients || !Array.isArray(recipients) || recipients.length === 0) {
      console.error("Recipients missing or invalid.")
      return new Response(
        JSON.stringify({ error: "Recipients array is required." }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 400 },
      )
    }

    if (!fileUrl || !reportTitle) {
      console.error("Missing fileUrl or reportTitle.")
      return new Response(
        JSON.stringify({ error: "Missing required fields: fileUrl and reportTitle are required." }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 400 },
      )
    }

    // === Email content ===
    const emailHtml = `
      <div style="font-family: sans-serif; padding: 20px;">
        <h1 style="color: #333;">Your Scheduled Report is Ready</h1>
        <p>Hello,</p>
        <p>Your report "<strong>${reportTitle}</strong>" was generated at: ${new Date().toUTCString()}.</p>
        <p>Please click the button below to download your file:</p>
        <a href="${fileUrl}" style="background-color: #007bff; color: white; padding: 15px 25px; text-decoration: none; border-radius: 5px; display: inline-block; font-size: 16px;">
          Download Report
        </a>
        <p style="margin-top: 20px; font-size: 12px; color: #888;">
          If you have any questions, please contact our support team.
        </p>
      </div>
    `

    const sendgridPayload = {
      personalizations: [{ to: recipients.map((email: string) => ({ email })) }],
      from: { email: SENDGRID_FROM_EMAIL },
      subject: `Your Report is Ready for Download: ${reportTitle}`,
      content: [{ type: "text/html", value: emailHtml }],
    }

    console.log("Sending email via SendGrid to:", recipients)
    const sendgridResponse = await fetch(SENDGRID_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${SENDGRID_API_KEY}`,
      },
      body: JSON.stringify(sendgridPayload),
    })

    if (!sendgridResponse.ok) {
      const errText = await sendgridResponse.text()
      console.error("SendGrid API error:", sendgridResponse.status, errText)
      return new Response(
        JSON.stringify({
          error: `Failed to send email via SendGrid (status ${sendgridResponse.status}). Check logs.`,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 500 },
      )
    }

    console.log("✅ Email with download link sent successfully via SendGrid.")
    return new Response(
      JSON.stringify({ message: "Report download link sent successfully." }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 202 },
    )
  } catch (err) {
    console.error("Fatal error in send-report function:", err.message)
    return new Response(
      JSON.stringify({ error: err.message }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 500 },
    )
  }
})
