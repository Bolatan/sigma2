import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { TeamManagement } from "@/components/team-management";

export default async function TeamsPage() {
  const cookieStore = cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/auth/login");
  }

  const { data: teams } = await supabase
    .from("teams")
    .select("*, team_members(*, profiles(*)), f_team_members:team_members!inner(*)")
    .or(`created_by.eq.${user.id},f_team_members.user_id.eq.${user.id}`);

  return <TeamManagement initialTeams={teams || []} />;
}
