import { createClient } from "@/lib/supabase/server"
import { redirect } from "next/navigation"
import { AnalyticsPageClient } from "@/components/analytics-page-client"

export default async function AdminAnalyticsPage() {
  // const supabase = createClient()
  // const {
  //   data: { user },
  // } = await supabase.auth.getUser()

  // if (!user) {
  //   redirect("/auth/login")
  // }

  // const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).single()

  // if (profile?.role !== "admin") {
  //   redirect("/auth/login")
  // }

  return (
    <div className="min-h-screen bg-background">
      <div className="border-b bg-card">
        <div className="container mx-auto px-4 py-4">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Advanced Analytics</h1>
            <p className="text-muted-foreground">Deep insights and automated reporting</p>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-8">
        <AnalyticsPageClient />
      </div>
    </div>
  )
}