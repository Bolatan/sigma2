// Supabase Edge Function: send-report
// Sends an email with a signed download link to recipients
// using SendGrid or Resend

import { serve } from "https://deno.land/std@0.168.0/http/server.ts"

// ---- CONFIG ----
const SENDGRID_API_KEY = Deno.env.get("SENDGRID_API_KEY")
const FROM_EMAIL = Deno.env.get("FROM_EMAIL") || "noreply@example.com"

if (!SENDGRID_API_KEY) {
  console.error("❌ SENDGRID_API_KEY is missing in environment variables")
}

serve(async (req: Request): Promise<Response> => {
  try {
    // 1️⃣ Check Content-Type
    const contentType = req.headers.get("content-type") || ""
    if (!contentType.includes("application/json")) {
      console.error("❌ Invalid Content-Type:", contentType)
      return new Response("Invalid Content-Type", { status: 400 })
    }

    // 2️⃣ Parse JSON body safely
    let payload: any
    try {
      payload = await req.json()
    } catch (err) {
      console.error("❌ Empty or invalid JSON body:", err.message)
      return new Response("Empty or invalid JSON body", { status: 400 })
    }

    console.log("📦 Received payload:", payload)

    const { recipients, fileUrl, reportTitle } = payload
    if (!recipients || !Array.isArray(recipients) || recipients.length === 0) {
      return new Response("Missing recipients", { status: 400 })
    }
    if (!fileUrl) {
      return new Response("Missing file URL", { status: 400 })
    }

    // 3️⃣ Build email body
    const subject = `📊 Report Available: ${reportTitle || "Scheduled Report"}`
    const htmlContent = `
      <div style="font-family: Arial, sans-serif; line-height: 1.5;">
        <h2>${reportTitle || "Your report is ready!"}</h2>
        <p>You can download the report using the link below (valid for 5 minutes):</p>
        <p><a href="${fileUrl}" style="color: #007bff;">Download Report</a></p>
        <br/>
        <p>Regards,<br/>Analytics System</p>
      </div>
    `

    // 4️⃣ Send email via SendGrid API
    const sendgridResponse = await fetch("https://api.sendgrid.com/v3/mail/send", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${SENDGRID_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        personalizations: [{ to: recipients.map((email: string) => ({ email })) }],
        from: { email: FROM_EMAIL, name: "Analytics Reports" },
        subject,
        content: [{ type: "text/html", value: htmlContent }],
      }),
    })

    if (!sendgridResponse.ok) {
      const text = await sendgridResponse.text()
      console.error("❌ SendGrid API error:", text)
      return new Response(`SendGrid error: ${text}`, { status: 500 })
    }

    console.log(`✅ Report email sent successfully to: ${recipients.join(", ")}`)
    return new Response(JSON.stringify({ success: true }), { status: 200 })
  } catch (err) {
    console.error("❌ Uncaught error in send-report function:", err)
    return new Response("Internal Server Error", { status: 500 })
  }
})
