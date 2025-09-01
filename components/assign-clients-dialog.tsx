"use client"

import { useState, useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";

interface AssignClientsDialogProps {
  surveyId: string | null;
  isOpen: boolean;
  onClose: () => void;
}

type Company = { id: string; name: string };
type Client = { id: string; full_name: string | null; email: string | null };

export function AssignClientsDialog({ surveyId, isOpen, onClose }: AssignClientsDialogProps) {
  const [companies, setCompanies] = useState<Company[]>([]);
  const [selectedCompanyId, setSelectedCompanyId] = useState<string | null>(null);
  const [clients, setClients] = useState<Client[]>([]);
  const [assignedClientIds, setAssignedClientIds] = useState<Set<string>>(new Set());
  const supabase = createClient();

  // Fetch companies
  useEffect(() => {
    const fetchCompanies = async () => {
      const { data, error } = await supabase.from("companies").select("id, name");
      if (data) setCompanies(data);
    };
    fetchCompanies();
  }, [supabase]);

  // Fetch clients when a company is selected
  useEffect(() => {
    if (selectedCompanyId) {
      const fetchClients = async () => {
        const { data, error } = await supabase
          .from("profiles")
          .select("id, full_name, email")
          .eq("role", "client")
          .eq("company_id", selectedCompanyId);
        if (data) setClients(data);
      };
      fetchClients();
    } else {
      setClients([]);
    }
  }, [selectedCompanyId, supabase]);

  // Fetch currently assigned clients for the survey
  useEffect(() => {
    if (surveyId) {
      const fetchAssignedClients = async () => {
        const { data, error } = await supabase
          .from("survey_clients")
          .select("client_id")
          .eq("survey_id", surveyId);
        if (data) {
          setAssignedClientIds(new Set(data.map((row) => row.client_id)));
        }
      };
      fetchAssignedClients();
    }
  }, [surveyId, supabase]);

  const handleToggleClient = (clientId: string) => {
    setAssignedClientIds((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(clientId)) {
        newSet.delete(clientId);
      } else {
        newSet.add(clientId);
      }
      return newSet;
    });
  };

  const handleSave = async () => {
    if (!surveyId) return;

    // First, delete all existing assignments for this survey
    await supabase.from("survey_clients").delete().eq("survey_id", surveyId);

    // Then, insert the new assignments
    const newAssignments = Array.from(assignedClientIds).map((clientId) => ({
      survey_id: surveyId,
      client_id: clientId,
    }));

    if (newAssignments.length > 0) {
      await supabase.from("survey_clients").insert(newAssignments);
    }

    onClose();
  };


  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Assign Clients to Survey</DialogTitle>
          <DialogDescription>Select a company to see its clients and assign them to the survey.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label>Company</Label>
            <Select onValueChange={setSelectedCompanyId}>
              <SelectTrigger>
                <SelectValue placeholder="Select a company" />
              </SelectTrigger>
              <SelectContent>
                {companies.map((company) => (
                  <SelectItem key={company.id} value={company.id}>
                    {company.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Clients</Label>
            <div className="max-h-60 overflow-y-auto border rounded-md p-2">
              {clients.length > 0 ? (
                clients.map((client) => (
                  <div key={client.id} className="flex items-center space-x-2 my-1">
                    <Checkbox
                      id={`client-${client.id}`}
                      checked={assignedClientIds.has(client.id)}
                      onCheckedChange={() => handleToggleClient(client.id)}
                    />
                    <Label htmlFor={`client-${client.id}`} className="font-normal">
                      {client.full_name || 'No name'} ({client.email})
                    </Label>
                  </div>
                ))
              ) : (
                <p className="text-sm text-muted-foreground">
                  {selectedCompanyId ? "No clients found for this company." : "Please select a company."}
                </p>
              )}
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSave}>Save Assignments</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
