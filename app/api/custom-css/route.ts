import { getSettings } from "@/app/admin/settings/actions"
import { NextResponse } from "next/server"

export async function GET() {
  const settings = await getSettings()
  const primaryColor = settings.primary_color || "oklch(0.47 0.13 258.338)"

  const css = `
    :root {
      --primary: ${primaryColor};
    }
  `

  return new NextResponse(css, {
    headers: {
      "Content-Type": "text/css",
    },
  })
}
