"use client"

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { AdvancedAnalytics } from "@/components/advanced-analytics"
import { AutomatedReporting } from "@/components/automated-reporting"

export function AnalyticsPageClient() {
  return (
    <Tabs defaultValue="analytics" className="space-y-6">
      <TabsList>
        <TabsTrigger value="analytics">Analytics</TabsTrigger>
        <TabsTrigger value="reporting">Automated Reports</TabsTrigger>
      </TabsList>

      <TabsContent value="analytics">
        <AdvancedAnalytics />
      </TabsContent>

      <TabsContent value="reporting">
        <AutomatedReporting />
      </TabsContent>
    </Tabs>
  )
}