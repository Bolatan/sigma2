"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  createTeam,
  inviteTeamMember,
  updateMemberRole,
  removeTeamMember,
  deleteTeam,
} from "@/app/teams/actions";
import { PlusCircle, MoreHorizontal, Trash2 } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function TeamManagement({ initialTeams }) {
  const [teams, setTeams] = useState(initialTeams);
  const [showCreateTeamDialog, setShowCreateTeamDialog] = useState(false);
  const [showInviteMemberDialog, setShowInviteMemberDialog] = useState(false);
  const [showDeleteTeamDialog, setShowDeleteTeamDialog] = useState(false);
  const [selectedTeam, setSelectedTeam] = useState(null);

  const handleCreateTeam = async (event) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const name = formData.get("name") as string;
    const { success, team } = await createTeam(name);
    if (success) {
      setTeams([...teams, team]);
      setShowCreateTeamDialog(false);
    } else {
      alert("Failed to create team.");
    }
  };

  const handleInviteMember = async (event) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const email = formData.get("email") as string;
    const role = formData.get("role") as "editor" | "viewer";
    const { success, member, message } = await inviteTeamMember(
      selectedTeam.id,
      email,
      role
    );
    if (success) {
      setTeams(
        teams.map((team) => {
          if (team.id === selectedTeam.id) {
            return {
              ...team,
              team_members: [...team.team_members, member],
            };
          }
          return team;
        })
      );
      setShowInviteMemberDialog(false);
    } else {
      alert(message);
    }
  };

  const handleUpdateMemberRole = async (teamId, userId, role) => {
    const { success } = await updateMemberRole(teamId, userId, role);
    if (success) {
      setTeams(
        teams.map((team) => {
          if (team.id === teamId) {
            return {
              ...team,
              team_members: team.team_members.map((member) => {
                if (member.user_id === userId) {
                  return { ...member, role };
                }
                return member;
              }),
            };
          }
          return team;
        })
      );
    } else {
      alert("Failed to update member role.");
    }
  };

  const handleRemoveTeamMember = async (teamId, userId) => {
    const { success } = await removeTeamMember(teamId, userId);
    if (success) {
      setTeams(
        teams.map((team) => {
          if (team.id === teamId) {
            return {
              ...team,
              team_members: team.team_members.filter(
                (member) => member.user_id !== userId
              ),
            };
          }
          return team;
        })
      );
    } else {
      alert("Failed to remove team member.");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Teams</h1>
        <Dialog open={showCreateTeamDialog} onOpenChange={setShowCreateTeamDialog}>
          <DialogTrigger asChild>
            <Button>
              <PlusCircle className="mr-2 h-4 w-4" />
              Create Team
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create a new team</DialogTitle>
              <DialogDescription>
                Teams allow you to collaborate on surveys with other users.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleCreateTeam}>
              <div className="grid gap-4 py-4">
                <div className="grid grid-cols-4 items-center gap-4">
                  <Label htmlFor="name" className="text-right">
                    Team Name
                  </Label>
                  <Input id="name" name="name" className="col-span-3" required />
                </div>
              </div>
              <DialogFooter>
                <Button type="submit">Create Team</Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {teams.map((team) => (
        <Card key={team.id}>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
                <CardTitle>{team.name}</CardTitle>
            </div>
            <Button variant="destructive" onClick={() => {
                setSelectedTeam(team);
                setShowDeleteTeamDialog(true);
            }}>
                <Trash2 className="mr-2 h-4 w-4" />
                Delete Team
            </Button>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold">Team Members</h3>
                <Button variant="outline" onClick={() => {
                    setSelectedTeam(team);
                    setShowInviteMemberDialog(true);
                }}>
                    <PlusCircle className="mr-2 h-4 w-4" />
                    Invite Member
                </Button>
            </div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {team.team_members && team.team_members.map((member) => (
                  <TableRow key={member.id}>
                    <TableCell>{member.profiles.full_name}</TableCell>
                    <TableCell>{member.profiles.email}</TableCell>
                    <TableCell>
                      <Select
                        value={member.role}
                        onValueChange={(role) =>
                          handleUpdateMemberRole(team.id, member.user_id, role)
                        }
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="owner">Owner</SelectItem>
                          <SelectItem value="editor">Editor</SelectItem>
                          <SelectItem value="viewer">Viewer</SelectItem>
                        </SelectContent>
                      </Select>
                    </TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" className="h-8 w-8 p-0">
                            <span className="sr-only">Open menu</span>
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem
                            onClick={() =>
                              handleRemoveTeamMember(team.id, member.user_id)
                            }
                          >
                            <Trash2 className="mr-2 h-4 w-4" />
                            Remove
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      ))}
      <Dialog open={showInviteMemberDialog} onOpenChange={setShowInviteMemberDialog}>
        <DialogContent>
            <DialogHeader>
            <DialogTitle>Invite a new team member to {selectedTeam?.name}</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleInviteMember}>
            <div className="grid gap-4 py-4">
                <div className="grid grid-cols-4 items-center gap-4">
                    <Label htmlFor="email" className="text-right">
                        Email
                    </Label>
                    <Input id="email" name="email" type="email" className="col-span-3" required />
                </div>
                <div className="grid grid-cols-4 items-center gap-4">
                    <Label htmlFor="role" className="text-right">
                        Role
                    </Label>
                    <Select name="role" defaultValue="viewer">
                        <SelectTrigger className="col-span-3">
                            <SelectValue placeholder="Select a role" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="editor">Editor</SelectItem>
                            <SelectItem value="viewer">Viewer</SelectItem>
                        </SelectContent>
                    </Select>
                </div>
            </div>
            <DialogFooter>
                <Button type="submit">Send Invitation</Button>
            </DialogFooter>
            </form>
        </DialogContent>
      </Dialog>
       <Dialog open={showDeleteTeamDialog} onOpenChange={setShowDeleteTeamDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Are you sure?</DialogTitle>
            <DialogDescription>
              This action cannot be undone. This will permanently delete the team
              and all of its data.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDeleteTeamDialog(false)}>Cancel</Button>
            <Button
              variant="destructive"
              onClick={async () => {
                const { success } = await deleteTeam(selectedTeam.id);
                if (success) {
                  setTeams(teams.filter((team) => team.id !== selectedTeam.id));
                  setShowDeleteTeamDialog(false);
                } else {
                  alert("Failed to delete team.");
                }
              }}
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}