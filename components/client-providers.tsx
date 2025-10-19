"use client"

import { ThemeProvider } from "@/components/theme-provider"
import { SyncProvider } from "@/components/sync-provider"
import { Toaster } from "@/components/ui/sonner"
import { logout } from "@/app/auth/actions"
import { Button } from "@/components/ui/button"

export function ClientProviders({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
    >
      <SyncProvider>{children}</SyncProvider>
      <Toaster />
    </ThemeProvider>
  )
}