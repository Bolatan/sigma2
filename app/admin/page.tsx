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

  if (!role && !roleError) {
    redirect("/auth/login?error=missing_profile")
  }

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
    // Render a detailed error message for debugging
    let errorMessage = "An unknown error occurred. Please try again later.";
    if (roleError) {
      errorMessage = `Error fetching user role: ${roleError.message}`;
    } else if (statsError) {
      errorMessage = `Error fetching dashboard stats: ${statsError.message}`;
    } else if (teamsError) {
      errorMessage = `Error fetching teams: ${teamsError.message}`;
    }

    return (
      <div className="flex justify-center items-center h-screen">
        <div className="text-center p-4">
          <h1 className="text-2xl font-bold">Could not load admin dashboard</h1>
          <p className="text-muted-foreground">Please try again later.</p>
          <div className="mt-4 p-2 bg-red-100 dark:bg-red-900 border border-red-400 dark:border-red-600 rounded-md">
            <p className="text-sm text-red-700 dark:text-red-300">
              <strong>Error Details:</strong>
            </p>
            <code className="text-xs text-red-600 dark:text-red-400 whitespace-pre-wrap">
              {errorMessage}
            </code>
          </div>
        </div>
      </div>
    );
  }

  return <AdminDashboard initialStats={stats} teams={teams || []} />

}
