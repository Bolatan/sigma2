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

  const { data: role, error: roleError } = await supabase.rpc("get_my_role").single()

  // This is the new bit
  if (!role && !roleError) {
    return (
      <div className="flex justify-center items-center h-screen">
        <div className="text-center">
          <h1 className="text-2xl font-bold">Could Not Determine User Role</h1>
          <p className="text-muted-foreground">
            Your user profile may be incomplete. Please contact support.
          </p>
        </div>
      </div>
    )
  }
  // End of new bit

  let stats: any = null
  let statsError: any = null
  let teams: any[] = []
  let teamsError: any = null

  if (role === "admin") {
    const { data: adminStats, error: adminStatsError } = await supabase.rpc("get_dashboard_stats").single()
    stats = adminStats
    statsError = adminStatsError

    const { data, error } = await supabase
      .from("teams")
      .select("*, team_members(*, profiles(*))")
    teams = data || []
    teamsError = error
  } else if (user) {
    // Fetch teams created by the user
    const { data: createdTeams, error: createdError } = await supabase
      .from("teams")
      .select("*, team_members(*, profiles(*))")
      .eq("created_by", user.id)

    // Fetch teams where the user is a member
    const { data: memberTeams, error: memberError } = await supabase
      .from("teams")
      .select("*, team_members!inner(*, profiles(*))")
      .eq("team_members.user_id", user.id)

    if (createdError || memberError) {
      teamsError = createdError || memberError
      console.error("Error fetching teams:", teamsError)
    } else {
      // Combine and deduplicate
      const allTeams = [...(createdTeams || []), ...(memberTeams || [])]
      teams = Array.from(new Map(allTeams.map((t) => [t.id, t])).values())
    }
  }

  if (roleError || teamsError || statsError) {
    if (roleError) {
      console.error("Error fetching role:", roleError)
    }
    if (statsError) {
      console.error("Error fetching stats:", statsError)
    }
    if (teamsError) {
      console.error("Error fetching teams:", teamsError)
    }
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
