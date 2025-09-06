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

  const { data: stats, error: statsError } = await supabase.rpc("get_dashboard_stats").single()
  const { data: teams, error: teamsError } = await supabase
    .from("teams")
    .select("*, team_members(*, profiles(*))")
    .or(`created_by.eq.${user.id},team_members.user_id.eq.${user.id}`);

  if (statsError || teamsError) {
    console.error("Error fetching admin data:", statsError || teamsError)
    // Render a friendly error message for the user
    return (
      <div className="flex justify-center items-center h-screen">
        <div className="text-center">
          <h1 className="text-2xl font-bold">Could not load admin dashboard</h1>
          <p className="text-muted-foreground">Please try again later.</p>
        </div>
      </div>
    )
  }

  return <AdminDashboard initialStats={stats} teams={teams || []} />

}
