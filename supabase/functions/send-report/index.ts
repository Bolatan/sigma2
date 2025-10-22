import { serve } from "https://deno.land/std@0.224.0/http/server.ts"

// IMPORTANT: This Edge Function uses SendGrid to send a report download link via email.
// This approach is used to prevent function timeouts and avoid complex domain verification policies.
//
// SETUP:
// 1. You need a SendGrid account and API key.
// 2. You should verify a "Single Sender" in your SendGrid account.
// 3. Set SENDGRID_API_KEY as a secret in your Supabase project dashboard.
// 4. Set SENDGRID_FROM_EMAIL as a secret, using the email you verified as a Single Sender.

const SENDGRID_API_KEY = Deno.env.get("SENDGRID_API_KEY")
const SENDGRID_FROM_EMAIL = Deno.env.get("SENDGRID_FROM_EMAIL")
const SENDGRID_API_URL = "https://api.sendgrid.com/v3/mail/send"

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
}

serve(async (req) => {
  console.log("send-report function invoked to send a download link.")

  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders })
  }

  try {
    console.log("Checking for environment variables...")
    if (SENDGRID_API_KEY) {
      console.log("SENDGRID_API_KEY secret found.")
    } else {
      console.error("CRITICAL: SENDGRID_API_KEY secret is missing.")
    }

    if (SENDGRID_FROM_EMAIL) {
      console.log("SENDGRID_FROM_EMAIL secret found.")
    } else {
      console.error("CRITICAL: SENDGRID_FROM_EMAIL secret is missing.")
    }

    if (!SENDGRID_API_KEY || !SENDGRID_FROM_EMAIL) {
      const error = { error: "Server configuration error: Required email environment variables are missing." }
      return new Response(JSON.stringify(error), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 500,
      })
    }

    // ✅ Safe JSON parsing
    const rawBody = await req.text()
    if (!rawBody) {
      console.error("Empty request body received.")
      return new Response(JSON.stringify({ error: "Empty request body. Expected JSON payload." }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 400,
      })
    }

    let data
    try {
      data = JSON.parse(rawBody)
    } catch {
      console.error("Malformed JSON body.")
      return new Response(JSON.stringify({ error: "Malformed JSON in request body." }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 400,
      })
    }

    const { recipients, fileUrl, reportTitle } = data

    // Validate incoming request fields
    if (!recipients || !Array.isArray(recipients) || recipients.length === 0) {
      return new Response(JSON.stringify({ error: "Recipients array is required." }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 400,
      })
    }

    if (!fileUrl || !reportTitle) {
      return new Response(JSON.stringify({ error: "Missing required fields: fileUrl and reportTitle are required." }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 400,
      })
    }

    // Email HTML body
    const emailHtml = `
      <div style="font-family: sans-serif; padding: 20px;">
        <h1 style="color: #333;">Your Scheduled Report is Ready</h1>
        <p>Hello,</p>
        <p>Your report, "<strong>${reportTitle}</strong>," was generated at: ${new Date().toUTCString()}.</p>
        <p>Please click the button below to download your file:</p>
        <a href="${fileUrl}" style="background-color: #007bff; color: white; padding: 15px 25px; text-decoration: none; border-radius: 5px; display: inline-block; font-size: 16px;">
          Download Report
        </a>
        <p style="margin-top: 20px; font-size: 12px; color: #888;">
          If you have any questions, please contact our support team.
        </p>
      </div>
    `

    // Construct the SendGrid payload
    const sendgridPayload = {
      personalizations: [
        {
          to: recipients.map((email: string) => ({ email })),
        },
      ],
      from: { email: SENDGRID_FROM_EMAIL },
      subject: `Your Report is Ready for Download: ${reportTitle}`,
      content: [{ type: "text/html", value: emailHtml }],
    }

    console.log(`Attempting to send email from '${SENDGRID_FROM_EMAIL}' via SendGrid...`)

    const sendgridResponse = await fetch(SENDGRID_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${SENDGRID_API_KEY}`,
      },
      body: JSON.stringify(sendgridPayload),
    })

    if (!sendgridResponse.ok) {
      const responseBodyText = await sendgridResponse.text()
      console.error(`Failed to send email via SendGrid. API returned status: ${sendgridResponse.status}`)
      console.error("SendGrid Response Body:", responseBodyText)
      throw new Error(`SendGrid API Error (${sendgridResponse.status}): ${responseBodyText}`)
    }

    console.log("Email with download link sent successfully via SendGrid.")
    return new Response(JSON.stringify({ message: "Report download link sent successfully." }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 202, // SendGrid returns 202 Accepted
    })
  } catch (error) {
    console.error("Fatal error in send-report function:", error.message)
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    })
  }
})
