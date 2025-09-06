import { GeistSans } from "geist/font/sans"
import { GeistMono } from "geist/font/mono"
import "./globals.css"
import { ThemeProvider } from "@/components/theme-provider"
import { getSettings } from "@/app/admin/settings/actions"
import { Toaster } from "@/components/ui/sonner"
import { Analytics } from '@vercel/analytics/next'

export async function generateMetadata() {
  const settings = await getSettings()
  return {
    title: settings.site_title || "Next.js Admin Dashboard",
    description: "A comprehensive admin dashboard built with Next.js.",
    icons: {
      icon: settings.logo_url || undefined,
    },
  }
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const settings = await getSettings()
  const primaryColor = settings.primary_color || "oklch(0.47 0.13 258.338)"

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
        <Analytics />
      </body>
    </html>
  )
}
