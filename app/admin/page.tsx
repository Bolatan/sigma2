import { AdminDashboard } from "@/components/admin-dashboard"
import { createSupabaseServerClient } from "@/lib/supabase/server"
import { redirect } from "next/navigation"

export default async function AdminPage() {
  const supabase = createSupabaseServerClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return redirect("/auth/login")
  }

  const statsPromise = supabase.rpc("get_dashboard_stats").single()
  const clientsPromise = supabase.from("profiles").select(`
    id,
    full_name,
    email,
    company_id,
    companies!company_id(name)
  `).eq("role", "client")

  const [statsResult, clientsResult] = await Promise.all([
    statsPromise,
    clientsPromise,
  ])

  if (statsResult.error) {
    console.error("Error fetching dashboard stats:", statsResult.error)
  }
  if (clientsResult.error) {
    console.error("Error fetching clients:", clientsResult.error)
    // Render a friendly error message for the user
    return (
      <div className="flex justify-center items-center h-screen">
        <div className="text-center">
          <h1 className="text-2xl font-bold">Could not load client data</h1>
          <p className="text-muted-foreground">Please try again later.</p>
        </div>
      </div>
    )
  }

  return <AdminDashboard initialStats={statsResult.data} initialClients={clientsResult.data || []} />
}
