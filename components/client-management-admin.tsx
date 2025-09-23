"use client"

import { useState, useEffect } from "react"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { MoreHorizontal } from "lucide-react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { ClientFormDialog } from "./client-form-dialog"
import { DeleteClientDialog } from "./delete-client-dialog"

type Client = {
  id: string
  full_name: string
  username: string
  email: string
  company_id: string | null
  companies: {
    name: string
  } | null
}

export function ClientManagementAdmin() {
  const [clients, setClients] = useState<Client[]>([])
  const [loading, setLoading] = useState(true)
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [editingClient, setEditingClient] = useState<Client | null>(null)
  const [deletingClient, setDeletingClient] = useState<Client | null>(null)
  const supabase = createClient()

  useEffect(() => {
    fetchClients()
  }, [])

  const fetchClients = async () => {
    try {
      setLoading(true)
      // Step 1: Fetch client profiles
      const { data: profiles, error: profilesError } = await supabase
        .from("profiles")
        .select("*")
        .eq("role", "client")

      if (profilesError) throw profilesError

      if (profiles) {
        // Step 2: For each client, fetch their company name
        const clientsWithCompany = await Promise.all(
          profiles.map(async (profile) => {
            let companyName = null
            if (profile.company_id) {
              const { data: company, error: companyError } = await supabase
                .from("companies")
                .select("name")
                .eq("id", profile.company_id)
                .single()

              if (companyError) {
                console.error(`Error fetching company for client ${profile.id}:`, companyError.message)
              } else {
                companyName = company?.name
              }
            }
            // Step 3: Combine profile data with company name
            return {
              ...profile,
              companies: companyName ? { name: companyName } : null,
            }
          })
        )
        setClients(clientsWithCompany as any)
      }
    } catch (error: any) {
      console.error("Error fetching clients:", error.message)
    } finally {
      setLoading(false)
    }
  }

  const handleAddClick = () => {
    setEditingClient(null)
    setIsFormOpen(true)
  }

  const handleEditClick = (client: Client) => {
    setEditingClient(client)
    setIsFormOpen(true)
  }

  const handleDeleteClick = (client: Client) => {
    setDeletingClient(client)
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <div>
          <CardTitle>Client User Management</CardTitle>
          <CardDescription>Manage client users and their company assignments.</CardDescription>
        </div>
        <Button onClick={handleAddClick}>Add Client</Button>
      </CardHeader>
      <CardContent>
        {loading ? (
          <p>Loading clients...</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Username</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Company</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {clients.map((client) => (
                <TableRow key={client.id}>
                  <TableCell>{client.full_name}</TableCell>
                  <TableCell>{client.username}</TableCell>
                  <TableCell>{client.email}</TableCell>
                  <TableCell>{client.companies?.name || "N/A"}</TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" className="h-8 w-8 p-0">
                          <span className="sr-only">Open menu</span>
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => handleEditClick(client)}>Edit</DropdownMenuItem>
                        <DropdownMenuItem
                          className="text-destructive"
                          onClick={() => handleDeleteClick(client)}
                        >
                          Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
      <ClientFormDialog
        isOpen={isFormOpen}
        onOpenChange={setIsFormOpen}
        onClientAdded={fetchClients}
        client={editingClient}
      />
      {deletingClient && (
        <DeleteClientDialog
          isOpen={!!deletingClient}
          onOpenChange={(isOpen) => !isOpen && setDeletingClient(null)}
          clientId={deletingClient.id}
          clientName={deletingClient.full_name}
          onClientDeleted={fetchClients}
        />
      )}
    </Card>
  )
}
