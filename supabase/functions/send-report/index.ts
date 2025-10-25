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
    // Enhanced logging for debugging.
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

    const requestBody = await req.text()
    if (!requestBody) {
      return new Response(JSON.stringify({ error: "Request body cannot be empty." }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 400,
      })
    }

    let parsedBody
    try {
      parsedBody = JSON.parse(requestBody)
    } catch (jsonError) {
      console.error("JSON parsing error:", jsonError.message)
      return new Response(JSON.stringify({ error: "Invalid JSON in request body." }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 400,
      })
    }

    // Accommodate for direct `fetch` calls (payload at root) and `invoke` calls (payload in `body`)
    const { recipients, fileUrl, reportTitle } = parsedBody.body || parsedBody

    // Validate incoming request body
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

    // Email HTML body with a prominent download button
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

    // Construct the SendGrid API payload (no attachment)
    const sendgridPayload = {
      personalizations: [{
        to: recipients.map((email: string) => ({ email })),
      }],
      from: {
        email: SENDGRID_FROM_EMAIL,
      },
      subject: `Your Report is Ready for Download: ${reportTitle}`,
      content: [
        {
          type: "text/html",
          value: emailHtml,
        },
      ],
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

      // Create a more detailed and user-friendly error message.
      const errorMessage = `A problem occurred with the email service (SendGrid status: ${sendgridResponse.status}). Please check the function logs and ensure that the SendGrid API key and sender email are configured correctly.`
      console.error("Detailed error for client:", errorMessage)

      // The responseBodyText from SendGrid might contain sensitive info, so we use a generic but informative error for the client.
      throw new Error(errorMessage)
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