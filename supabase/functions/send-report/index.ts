import { serve } from "https://deno.land/std@0.224.0/http/server.ts"

// IMPORTANT: This Edge Function uses Resend (resend.com) to send emails.
// 1. You need a Resend account and API key.
// 2. Set RESEND_API_KEY as an environment variable in your Supabase project.
// 3. The 'from' email address MUST be from a domain you have verified with Resend.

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
    const {
      recipients,
      fileName,
      fileUrl, // Now a URL instead of base64 content
      reportTitle,
    } = await req.json()

    // Validate inputs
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
    if (!RESEND_API_KEY || !RESEND_FROM_EMAIL) {
      console.error("RESEND_API_KEY or RESEND_FROM_EMAIL is not set.")
      throw new Error("Server configuration error: Email environment variables are missing.")
    }

    // Construct email body
    const emailHtml = `
      <div>
        <h1>Your Scheduled Report is Ready</h1>
        <p>Hello,</p>
        <p>Please find attached the report: "<strong>${reportTitle}</strong>".</p>
        <p>This report was generated at: ${new Date().toUTCString()}</p>
        <p>If you have any questions, please contact our support team.</p>
      </div>
    `

    // Send email using Resend
    // Resend will fetch the content from the URL. This avoids payload size limits.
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
            path: fileUrl, // Use 'path' for URL-based attachments
          },
        ],
      }),
    })

    const responseBodyText = await resendResponse.text()

    if (!resendResponse.ok) {
      console.error(`Failed to send email via Resend. Status: ${resendResponse.status}`)
      console.error("Response body:", responseBodyText)
      try {
        const errorBody = JSON.parse(responseBodyText)
        throw new Error(`Failed to send email: ${errorBody.message || "Unknown Resend API error"}`)
      } catch (e) {
        throw new Error(`Failed to send email: Invalid JSON response from Resend. Body: ${responseBodyText}`)
      }
    }

    try {
      const data = JSON.parse(responseBodyText)
      return new Response(JSON.stringify({ message: "Report sent successfully.", data }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      })
    } catch (e) {
      // If Resend returns a 2xx status but the body is not JSON,
      // we still consider it a success but log the parsing error.
      console.warn("Could not parse Resend's success response, but email was likely sent.", e)
      return new Response(JSON.stringify({
        message: "Report sent, but server response was not valid JSON.",
        response: responseBodyText,
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      })
    }
  } catch (error) {
    console.error("Error in send-report function:", error)
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    })
  }
})