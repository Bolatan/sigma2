"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { logUserAction } from "@/lib/server/audit-log";

export async function createTeam(name: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, message: "Not authenticated." };
  }

  const { data: team, error } = await supabase
    .from("teams")
    .insert({ name, created_by: user.id })
    .select()
    .single();

  if (error) {
    return { success: false, message: `Failed to create team: ${error.message}` };
  }

  // Add the creator as the owner of the team
  const { error: memberError } = await supabase
    .from("team_members")
    .insert({ team_id: team.id, user_id: user.id, role: "owner" });

  if (memberError) {
    // If adding the member fails, we should probably delete the team
    // to avoid an orphaned team. For simplicity, we'll just log the error.
    console.error("Failed to add owner to team:", memberError);
    return { success: false, message: `Failed to add owner to team: ${memberError.message}` };
  }

  const { data: newTeam, error: newTeamError } = await supabase
    .from("teams")
    .select("*, team_members(*, profiles(*))")
    .eq("id", team.id)
    .single();

  if (newTeamError) {
    console.error("Failed to fetch new team:", newTeamError);
    return { success: false, message: `Failed to fetch new team: ${newTeamError.message}` };
  }

  revalidatePath("/teams");
  await logUserAction("create_team", {
    team_id: newTeam.id,
    team_name: newTeam.name,
  });
  return { success: true, team: newTeam };
}

export async function inviteTeamMember(teamId: string, email: string, role: "editor" | "viewer") {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return { success: false, message: "Not authenticated." };
    }

    // Find the user by email
    const { data: invitedUser, error: userError } = await supabase
      .from("profiles")
      .select("id")
      .eq("email", email)
      .single();

    if (userError || !invitedUser) {
      return { success: false, message: "User with that email not found." };
    }

    const { data: newMember, error } = await supabase
      .from("team_members")
      .insert({ team_id: teamId, user_id: invitedUser.id, role })
      .select("*, profiles(*)")
      .single();

    if (error) {
      if (error.code === '23505') { // Unique constraint violation
        return { success: false, message: "User is already a member of this team." };
      }
      return { success: false, message: `Failed to invite member: ${error.message}` };
    }

    revalidatePath("/teams");
    await logUserAction("invite_team_member", {
      team_id: teamId,
      invited_user_id: newMember.user_id,
      role,
    });
    return { success: true, member: newMember };
  }

export async function updateMemberRole(teamId: string, userId: string, role: "editor" | "viewer" | "owner") {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, message: "Not authenticated." };
  }

  const { error } = await supabase
    .from("team_members")
    .update({ role })
    .eq("team_id", teamId)
    .eq("user_id", userId);

  if (error) {
    return { success: false, message: `Failed to update role: ${error.message}` };
  }

  revalidatePath("/teams");
  await logUserAction("update_member_role", {
    team_id: teamId,
    user_id: userId,
    new_role: role,
  });
  return { success: true, message: "Member role updated successfully." };
}

export async function removeTeamMember(teamId: string, userId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, message: "Not authenticated." };
  }

  const { error } = await supabase
    .from("team_members")
    .delete()
    .eq("team_id", teamId)
    .eq("user_id", userId);

  if (error) {
    return { success: false, message: `Failed to remove member: ${error.message}` };
  }

  revalidatePath("/teams");
  await logUserAction("remove_team_member", {
    team_id: teamId,
    removed_user_id: userId,
  });
  return { success: true, message: "Team member removed successfully." };
}

export async function deleteTeam(teamId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, message: "Not authenticated." };
  }

  const { error } = await supabase.from("teams").delete().eq("id", teamId);

  if (error) {
    return { success: false, message: `Failed to delete team: ${error.message}` };
  }

  revalidatePath("/teams");
  await logUserAction("delete_team", { team_id: teamId });
  return { success: true, message: "Team deleted successfully." };
}