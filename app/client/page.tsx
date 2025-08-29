import { createClient } from "@/lib/supabase/server"
import { redirect } from "next/navigation"
import { ClientDashboard } from "@/components/client-dashboard"

export default async function ClientPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect("/auth/login")
  }

  return <ClientDashboard />
}
