import { serve } from "https://deno.land/std@0.224.0/http/server.ts"

// =====================================================
// SUPABASE EDGE FUNCTION: send-report
// Sends a report download link by email via SendGrid.
// =====================================================

// 🔧 SETUP STEPS
// 1. Create a SendGrid account and get your API key.
// 2. In SendGrid, verify a "Single Sender" (your sender email).
// 3. In the Supabase Dashboard → Project → Settings → Secrets:
//      - Add SENDGRID_API_KEY
//      - Add SENDGRID_FROM_EMAIL  (must match the verified sender email)
// 4. Deploy this function:
//      supabase functions deploy send-report
// 5. Test it with Supabase client invoke() or fetch().
//
// Example body:
// {
//   "recipients": ["user@example.com"],
//   "fileUrl": "https://example.com/report.pdf",
//   "reportTitle": "Monthly Analytics Report"
// }

const SENDGRID_API_KEY = Deno.env.get("SENDGRID_API_KEY")
const SENDGRID_FROM_EMAIL = Deno.env.get("SENDGRID_FROM_EMAIL")
const SENDGRID_API_URL = "https://api.sendgrid.com/v3/mail/send"

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
}

// =====================================================
// MAIN SERVER HANDLER
// =====================================================
serve(async (req) => {
  console.log("✅ send-report function invoked to send a download link.")

  // --- Handle CORS preflight ---
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders })
  }

  try {
    // --- Validate environment variables ---
    if (!SENDGRID_API_KEY || !SENDGRID_FROM_EMAIL) {
      console.error("❌ Missing SendGrid environment variables.")
      return new Response(
        JSON.stringify({
          error:
            "Server configuration error: SENDGRID_API_KEY or SENDGRID_FROM_EMAIL is missing.",
        }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 500,
        }
      )
    }

    // --- Parse request body safely ---
    let parsedBody
    try {
      parsedBody = await req.json()
    } catch (err) {
      console.error("❌ Empty or invalid JSON body:", err.message)
      return new Response(JSON.stringify({ error: "Empty or invalid JSON body." }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 400,
      })
    }

    console.log("📦 Parsed request body:", parsedBody)

    // Support both `invoke()` and direct `fetch()` JSON formats
    const { recipients, fileUrl, reportTitle } = parsedBody.body || parsedBody

    // --- Validate request fields ---
    if (!recipients || !Array.isArray(recipients) || recipients.length === 0) {
      console.error("❌ Missing recipients.")
      return new Response(JSON.stringify({ error: "Recipients array is required." }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 400,
      })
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

    // --- Build email content ---
    const emailHtml = `
      <div style="font-family: sans-serif; padding: 20px;">
        <h1 style="color: #333;">📊 Your Scheduled Report is Ready</h1>
        <p>Hello,</p>
        <p>Your report "<strong>${reportTitle}</strong>" was generated on ${new Date().toUTCString()}.</p>
        <p>
          <a href="${fileUrl}"
             style="background-color: #007bff; color: #fff; padding: 12px 20px;
                    text-decoration: none; border-radius: 5px; display: inline-block; margin-top: 10px;">
            Download Report
          </a>
        </p>
        <p style="margin-top: 20px; font-size: 12px; color: #666;">
          If you didn’t request this report, please ignore this email.
        </p>
      </div>
    `

    // --- Build SendGrid payload ---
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

    // --- Send email through SendGrid ---
    console.log(`📨 Sending email from '${SENDGRID_FROM_EMAIL}' to`, recipients)

    const sendgridResponse = await fetch(SENDGRID_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${SENDGRID_API_KEY}`,
      },
      body: JSON.stringify(sendgridPayload),
    })

    // --- Handle SendGrid response ---
    if (!sendgridResponse.ok) {
      const errorText = await sendgridResponse.text()
      console.error(`❌ SendGrid API returned ${sendgridResponse.status}:`, errorText)
      return new Response(
        JSON.stringify({
          error: `SendGrid email failed (status ${sendgridResponse.status}). Check your API key or sender settings.`,
        }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: sendgridResponse.status,
        }
      )
    }

    console.log("✅ Email with download link sent successfully via SendGrid.")

    return new Response(
      JSON.stringify({ message: "Report download link sent successfully." }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 202,
      }
    )
  } catch (error) {
    console.error("💥 Fatal error in send-report function:", error.message)
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    })
  }
})
