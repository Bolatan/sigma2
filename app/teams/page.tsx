import { createSupabaseServerClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { TeamManagement } from "@/components/team-management";

export default async function TeamsPage() {
  const supabase = createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/auth/login");
  }

  const { data: teams } = await supabase
    .from("teams")
    .select("*, team_members(*, profiles(*))")
    .or(`created_by.eq.${user.id},team_members.user_id.eq.${user.id}`);

  return <TeamManagement initialTeams={teams || []} />;
}
