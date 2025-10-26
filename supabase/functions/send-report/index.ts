// supabase/functions/send-report/index.ts
import { serve } from "https://deno.land/std@0.224.0/http/server.ts"

// ✅ Replace with your actual SendGrid API key (use Supabase secrets, not inline)
const SENDGRID_API_KEY = Deno.env.get("SENDGRID_API_KEY")

serve(async (req) => {
  console.log("📩 Send-report function invoked")

  // 1️⃣ Handle missing or invalid JSON safely
  let payload: {
    recipients?: string[]
    fileUrl?: string
    reportTitle?: string
  }

  try {
    payload = await req.json()
  } catch (err) {
    console.error("❌ Empty or invalid JSON body:", err.message)
    return new Response("Empty or invalid JSON body", { status: 400 })
  }

  if (!payload) {
    console.error("❌ Empty request body.")
    return new Response("Empty request body.", { status: 400 })
  }

  const { recipients, fileUrl, reportTitle } = payload

  // 2️⃣ Validate required fields
  if (!recipients || !Array.isArray(recipients) || recipients.length === 0) {
    console.error("❌ Recipients array is required and cannot be empty.")
    return new Response("Recipients array is required.", { status: 400 })
  }

  if (!fileUrl || !reportTitle) {
    console.error("❌ Missing required fields: fileUrl and reportTitle are required.")
    return new Response("Missing required fields: fileUrl and reportTitle are required.", {
      status: 400,
    })
  }

  // 3️⃣ Validate SendGrid setup
  if (!SENDGRID_API_KEY) {
    console.error("❌ Missing SENDGRID_API_KEY in environment.")
    return new Response("Missing SENDGRID_API_KEY.", { status: 500 })
  }

  // 4️⃣ Construct the email payload
  const message = {
    personalizations: [
      {
        to: recipients.map((email) => ({ email })),
        subject: `📊 Your report is ready: ${reportTitle}`,
      },
    ],
    from: { email: "noreply@yourapp.com", name: "Reports System" },
    content: [
      {
        type: "text/html",
        value: `
          <p>Hello,</p>
          <p>Your requested report "<strong>${reportTitle}</strong>" is now ready for download.</p>
          <p><a href="${fileUrl}" target="_blank">Click here to download your report</a></p>
          <br/>
          <p>Best regards,<br/>The Reports Team</p>
        `,
      },
    ],
  }

  // 5️⃣ Send email via SendGrid
  try {
    const sendRes = await fetch("https://api.sendgrid.com/v3/mail/send", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${SENDGRID_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(message),
    })

    if (!sendRes.ok) {
      const errText = await sendRes.text()
      console.error(`❌ SendGrid error (${sendRes.status}):`, errText)
      return new Response(`SendGrid error: ${errText}`, { status: sendRes.status })
    }

    console.log(`✅ Email with download link sent successfully via SendGrid.`)
    return new Response(
      JSON.stringify({ success: true, message: "Email sent successfully" }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    )
  } catch (err) {
    console.error("❌ Error sending email via SendGrid:", err)
    return new Response(`Error sending email: ${err.message}`, { status: 500 })
  }
})
