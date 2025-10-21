import { serve } from "https://deno.land/std@0.224.0/http/server.ts"
import { encodeBase64 } from "https://deno.land/std@0.224.0/encoding/base64.ts"

// IMPORTANT: This Edge Function now uses SendGrid to send emails.
// 1. You need a SendGrid account and API key.
// 2. Set SENDGRID_API_KEY as an environment variable in your Supabase project.
// 3. Set SENDGRID_FROM_EMAIL to a verified sender email in your SendGrid account.

const SENDGRID_API_KEY = Deno.env.get("SENDGRID_API_KEY")
const SENDGRID_FROM_EMAIL = Deno.env.get("SENDGRID_FROM_EMAIL")
const SENDGRID_API_URL = "https://api.sendgrid.com/v3/mail/send"

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
}

async function fetchAndEncode(url: string): Promise<string> {
  const response = await fetch(url)
  if (!response.ok) {
    throw new Error(`Failed to fetch attachment from URL: ${url}. Status: ${response.status}`)
  }
  const fileBytes = new Uint8Array(await response.arrayBuffer())
  return encodeBase64(fileBytes)
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders })
  }

  try {
    const {
      recipients,
      fileName,
      fileUrl,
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
    if (!SENDGRID_API_KEY || !SENDGRID_FROM_EMAIL) {
      console.error("SENDGRID_API_KEY or SENDGRID_FROM_EMAIL is not set.")
      throw new Error("Server configuration error: Email environment variables are missing.")
    }

    // Fetch and Base64-encode the attachment
    const attachmentContent = await fetchAndEncode(fileUrl)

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

    // Construct the SendGrid API payload
    const sendgridPayload = {
      personalizations: [{
        to: recipients.map((email: string) => ({ email })),
      }],
      from: {
        email: SENDGRID_FROM_EMAIL,
      },
      subject: `Your Report: ${reportTitle}`,
      content: [
        {
          type: "text/html",
          value: emailHtml,
        },
      ],
      attachments: [
        {
          content: attachmentContent,
          filename: fileName,
          disposition: "attachment",
        },
      ],
    }

    // Send email using SendGrid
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
      console.error(`Failed to send email via SendGrid. Status: ${sendgridResponse.status}`)
      console.error("Response body:", responseBodyText)
      throw new Error(`Failed to send email: ${responseBodyText}`)
    }

    return new Response(JSON.stringify({ message: "Report sent successfully." }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 202, // SendGrid returns 202 Accepted
    })
  } catch (error) {
    console.error("Error in send-report function:", error)
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    })
  }
})