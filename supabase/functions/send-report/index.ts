import { serve } from "https://deno.land/std@0.224.0/http/server.ts"

// === CONFIG ===
// Requires the following secrets in Supabase Dashboard → Project → Functions → Secrets:
//  - SENDGRID_API_KEY
//  - SENDGRID_FROM_EMAIL

const SENDGRID_API_KEY = Deno.env.get("SENDGRID_API_KEY")
const SENDGRID_FROM_EMAIL = Deno.env.get("SENDGRID_FROM_EMAIL")
const SENDGRID_API_URL = "https://api.sendgrid.com/v3/mail/send"

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
}

// === MAIN HANDLER ===
serve(async (req) => {
  console.log("📨 send-report function invoked")

  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders })
  }

  try {
    // === Step 1: Check environment ===
    if (!SENDGRID_API_KEY || !SENDGRID_FROM_EMAIL) {
      console.error("❌ Missing SENDGRID_API_KEY or SENDGRID_FROM_EMAIL")
      return new Response(
        JSON.stringify({
          error: "Missing required email configuration in environment.",
        }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 500,
        },
      )
    }

    // === Step 2: Parse JSON safely ===
    let parsedBody
    try {
      const text = await req.text()
      console.log("🧾 Raw request body:", text)

      if (!text || text.trim() === "") {
        throw new Error("Empty request body.")
      }

      parsedBody = JSON.parse(text)
    } catch (err) {
      console.error("❌ Invalid or empty JSON body:", err.message)
      return new Response(
        JSON.stringify({
          error: `Empty or invalid JSON body: ${err.message}`,
        }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 400,
        },
      )
    }

    // === Step 3: Validate payload ===
    const { recipients, fileUrl, reportTitle } = parsedBody
    console.log("✅ Parsed payload:", parsedBody)

    if (!recipients || !Array.isArray(recipients) || recipients.length === 0) {
      return new Response(
        JSON.stringify({ error: "Recipients array is required." }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 400,
        },
      )
    }

    if (!fileUrl || !reportTitle) {
      return new Response(
        JSON.stringify({
          error: "Missing required fields: fileUrl and reportTitle are required.",
        }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 400,
        },
      )
    }

    // === Step 4: Compose email ===
    const emailHtml = `
      <div style="font-family: sans-serif; padding: 20px;">
        <h2 style="color:#333;">📊 Your Report is Ready for Download</h2>
        <p>Your report <strong>${reportTitle}</strong> was generated successfully.</p>
        <p>
          <a href="${fileUrl}"
             style="background-color:#007bff;color:#fff;padding:10px 18px;
                    text-decoration:none;border-radius:6px;display:inline-block;">
            Download Report
          </a>
        </p>
        <p style="color:#666;font-size:12px;margin-top:20px;">
          This link will expire in 5 minutes.
        </p>
      </div>
    `

    // === Step 5: Send via SendGrid ===
    const sendgridPayload = {
      personalizations: [
        { to: recipients.map((email: string) => ({ email })) },
      ],
      from: { email: SENDGRID_FROM_EMAIL },
      subject: `Your Scheduled Report: ${reportTitle}`,
      content: [{ type: "text/html", value: emailHtml }],
    }

    console.log("📤 Sending email via SendGrid...")

    const sendResponse = await fetch(SENDGRID_API_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${SENDGRID_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(sendgridPayload),
    })

    if (!sendResponse.ok) {
      const respText = await sendResponse.text()
      console.error("❌ SendGrid error:", sendResponse.status, respText)
      return new Response(
        JSON.stringify({
          error: `SendGrid failed (${sendResponse.status}): ${respText}`,
        }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 500,
        },
      )
    }

    console.log("✅ Email sent successfully via SendGrid.")
    return new Response(
      JSON.stringify({ message: "Report download link sent successfully." }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 200 },
    )
  } catch (err) {
    console.error("💥 Unhandled error:", err)
    return new Response(
      JSON.stringify({ error: err.message || "Unexpected server error." }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 500 },
    )
  }
})
