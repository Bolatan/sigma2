import { AdminDashboard } from "@/components/admin-dashboard"
import { createClient } from "@/lib/supabase/server"
import { redirect } from "next/navigation"
import { cookies } from "next/headers"

export default async function AdminPage() {
  const cookieStore = cookies()
  const supabase = createClient(cookieStore)
  const { data, error } = await supabase.auth.getUser()
  const user = data?.user

  if (error || !user) {
    return redirect("/auth/login")
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single()

  if (profileError || !profile) {
    // This case handles both error and no profile found.
    // If no profile, it's safer to redirect to login.
    // Log the error for debugging.
    console.error("Error fetching profile or profile not found:", profileError)
    return redirect("/auth/login?error=missing_profile")
  }

  // Explicitly check for admin role
  if (profile.role !== "admin") {
    // Redirect non-admin users. This is a security best practice.
    return redirect("/")
  }

  // Admin-specific data fetching
  const { data: stats, error: statsError } = await supabase.rpc("get_dashboard_stats").single()
  const { data: teams, error: teamsError } = await supabase
    .from("teams")
    .select("*")

  if (statsError || teamsError) {
    console.error("Error fetching admin data:", { statsError, teamsError })

    // Build a detailed error message for admins
    const errorMessages = [];
    if (statsError) errorMessages.push(`Stats Error: ${statsError.message}`);
    if (teamsError) errorMessages.push(`Teams Error: ${teamsError.message}`);
    const errorMessage = errorMessages.join("; ");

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
              {errorMessage || "An unknown error occurred."}
            </code>
          </div>
        </div>
      </div>
    )
  }

  return <AdminDashboard initialStats={stats} teams={teams || []} />

}
