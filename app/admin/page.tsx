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

  const [statsResult, projectsResult] = await Promise.all([
    supabase.rpc("get_dashboard_stats").single(),
    supabase.from("projects").select("*").order("created_at", { ascending: false }),
  ])

  const { data: stats, error: statsError } = statsResult
  const { data: projects, error: projectsError } = projectsResult

  if (statsError || projectsError) {
    console.error("Error fetching dashboard data:", { statsError, projectsError })

    // Render a friendly error message for the user
    return (
      <div className="flex justify-center items-center h-screen">
        <div className="text-center">
          <h1 className="text-2xl font-bold">Could not load dashboard data</h1>
          <p className="text-muted-foreground">Please try again later.</p>
        </div>
      </div>
    )
  }

  return <AdminDashboard initialStats={stats} initialProjects={projects || []} />

}
