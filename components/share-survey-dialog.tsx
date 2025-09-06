"use client";

import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";

export function ShareSurveyDialog({ surveyId, teamId, isOpen, onOpenChange }) {
  const [teamMembers, setTeamMembers] = useState([]);
  const [selectedMembers, setSelectedMembers] = useState([]);

  useEffect(() => {
    if (isOpen && teamId) {
      const supabase = createClient();
      const fetchTeamMembers = async () => {
        const { data, error } = await supabase
          .from("team_members")
          .select("*, profiles(*)")
          .eq("team_id", teamId);
        if (data) {
          setTeamMembers(data);
        }
      };
      fetchTeamMembers();
    }
  }, [isOpen, teamId]);

  const handleShare = async () => {
    // This is where you would implement the sharing logic.
    // For now, we'll just close the dialog.
    console.log("Sharing survey", surveyId, "with", selectedMembers);
    onOpenChange(false);
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Share Survey</DialogTitle>
          <DialogDescription>
            Share this survey with members of your team.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          {teamMembers.map((member) => (
            <div key={member.id} className="flex items-center space-x-2">
              <Checkbox
                id={`member-${member.id}`}
                checked={selectedMembers.includes(member.user_id)}
                onCheckedChange={(checked) => {
                  setSelectedMembers((prev) =>
                    checked
                      ? [...prev, member.user_id]
                      : prev.filter((id) => id !== member.user_id)
                  );
                }}
              />
              <Label htmlFor={`member-${member.id}`}>
                {member.profiles.full_name} ({member.profiles.email})
              </Label>
            </div>
          ))}
        </div>
        <DialogFooter>
          <Button onClick={handleShare}>Share</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
