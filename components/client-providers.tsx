"use client"

import { ThemeProvider } from "@/components/theme-provider"
import { SyncProvider } from "@/components/sync-provider"
import { Toaster } from "@/components/ui/sonner"

export function ClientProviders({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
    >
      <SyncProvider>
        {children}
      </SyncProvider>
      <Toaster />
    </ThemeProvider>
  )
}