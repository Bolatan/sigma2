import { serve } from "https://deno.land/std@0.224.0/http/server.ts"

// IMPORTANT: This Edge Function uses Resend to send emails.
// Resend's API is used because it supports URL-based attachments (`path`),
// which prevents the function from timing out with large files.
//
// SETUP:
// 1. You need a Resend account and API key.
// 2. You must verify a "Single Sender" in your Resend account. This does NOT require a custom domain.
// 3. Set RESEND_API_KEY as a secret in your Supabase project dashboard.
// 4. Set RESEND_FROM_EMAIL as a secret, using the email you verified as a Single Sender.

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY")
const RESEND_FROM_EMAIL = Deno.env.get("RESEND_FROM_EMAIL")
const RESEND_API_URL = "https://api.resend.com/emails"

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
}

serve(async (req) => {
  console.log("send-report function invoked.")

  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders })
  }

  try {
    // Enhanced logging to help debug configuration issues.
    console.log("Checking for environment variables...")
    if (RESEND_API_KEY) {
      console.log("RESEND_API_KEY secret found.")
    } else {
      console.error("CRITICAL: RESEND_API_KEY secret is missing.")
    }

    if (RESEND_FROM_EMAIL) {
      console.log("RESEND_FROM_EMAIL secret found.")
    } else {
      console.error("CRITICAL: RESEND_FROM_EMAIL secret is missing.")
    }

    if (!RESEND_API_KEY || !RESEND_FROM_EMAIL) {
      throw new Error("Server configuration error: Required email environment variables are missing.")
    }

    const {
      recipients,
      fileName,
      fileUrl,
      reportTitle,
    } = await req.json()

    // Validate incoming request body
    if (!recipients || !Array.isArray(recipients) || recipients.length === 0) {
      return new Response(JSON.stringify({ error: "Recipients array is required." }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 400,
      })
    }
    if (!fileName || !fileUrl || !reportTitle) {
      return new Response(JSON.stringify({ error: "Missing required fields: fileName, fileUrl, and reportTitle are required." }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 400,
      })
    }

    const emailHtml = `
      <div>
        <h1>Your Scheduled Report is Ready</h1>
        <p>Hello,</p>
        <p>Please find attached the report: "<strong>${reportTitle}</strong>".</p>
        <p>This report was generated at: ${new Date().toUTCString()}</p>
        <p>If you have any questions, please contact our support team.</p>
      </div>
    `

    console.log(`Attempting to send email from '${RESEND_FROM_EMAIL}' via Resend...`)
    const resendResponse = await fetch(RESEND_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${RESEND_API_KEY}`,
      },
      body: JSON.stringify({
        from: RESEND_FROM_EMAIL,
        to: recipients,
        subject: `Your Report: ${reportTitle}`,
        html: emailHtml,
        attachments: [
          {
            filename: fileName,
            path: fileUrl, // Use 'path' for URL-based attachments to prevent timeouts.
          },
        ],
      }),
    })

    if (!resendResponse.ok) {
      const responseBodyText = await resendResponse.text()
      console.error(`Failed to send email via Resend. API returned status: ${resendResponse.status}`)
      console.error("Resend Response Body:", responseBodyText)
      throw new Error(`Failed to send email. See function logs for the Resend API response.`)
    }

    console.log("Email sent successfully via Resend.")
    return new Response(JSON.stringify({ message: "Report sent successfully." }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    })
  } catch (error) {
    console.error("Fatal error in send-report function:", error.message)
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    })
  }
})