import { GeistSans } from "geist/font/sans"
import { GeistMono } from "geist/font/mono"
import "./globals.css"
import { ThemeProvider } from "@/components/theme-provider"
import { getSettings } from "@/app/admin/settings/actions"
import { Toaster } from "@/components/ui/sonner"

export async function generateMetadata() {
  try {
    const settings = await getSettings()
    if (settings) {
      return {
        title: settings.site_title || "Next.js Admin Dashboard",
        description: "A comprehensive admin dashboard built with Next.js.",
        icons: {
          icon: settings.logo_url || undefined,
        },
      }
    }
  } catch (error) {
    console.error("Error fetching settings for metadata:", error)
  }
  return {
    title: "Next.js Admin Dashboard",
    description: "A comprehensive admin dashboard built with Next.js.",
  }
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  let settings = { primary_color: "oklch(0.47 0.13 258.338)" }
  try {
    const fetchedSettings = await getSettings()
    if (fetchedSettings) {
      settings = { ...settings, ...fetchedSettings }
    }
  } catch (error) {
    console.error("Error fetching settings for layout:", error)
  }
  const primaryColor = settings.primary_color

  const customCss = `
    :root {
      --primary: ${primaryColor};
    }
  `

  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <body>
        <style dangerouslySetInnerHTML={{ __html: customCss }} />
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          {children}
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  )
}
