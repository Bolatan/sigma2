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
import { CompanyFormDialog } from "./company-form-dialog"
import { DeleteCompanyDialog } from "./delete-company-dialog"

type Company = {
  id: string
  name: string
  created_at: string
}

export function CompanyManagement() {
  const [companies, setCompanies] = useState<Company[]>([])
  const [loading, setLoading] = useState(true)
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [editingCompany, setEditingCompany] = useState<Company | null>(null)
  const [deletingCompany, setDeletingCompany] = useState<Company | null>(null)
  const supabase = createClient()

  useEffect(() => {
    fetchCompanies()
  }, [])

  const fetchCompanies = async () => {
    try {
      setLoading(true)
      const { data, error } = await supabase.from("companies").select("id, name, created_at")

      if (error) throw error
      if (data) setCompanies(data)
    } catch (error) {
      console.error("Error fetching companies:", error)
    } finally {
      setLoading(false)
    }
  }

  const handleAddClick = () => {
    setEditingCompany(null)
    setIsFormOpen(true)
  }

  const handleEditClick = (company: Company) => {
    setEditingCompany(company)
    setIsFormOpen(true)
  }

  const handleDeleteClick = (company: Company) => {
    setDeletingCompany(company)
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <div>
          <CardTitle>Company Management</CardTitle>
          <CardDescription>Manage client companies.</CardDescription>
        </div>
        <Button onClick={handleAddClick}>Add Company</Button>
      </CardHeader>
      <CardContent>
        {loading ? (
          <p>Loading companies...</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Created At</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {companies.map((company) => (
                <TableRow key={company.id}>
                  <TableCell>{company.name}</TableCell>
                  <TableCell>{new Date(company.created_at).toLocaleDateString()}</TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" className="h-8 w-8 p-0">
                          <span className="sr-only">Open menu</span>
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => handleEditClick(company)}>Edit</DropdownMenuItem>
                        <DropdownMenuItem
                          className="text-destructive"
                          onClick={() => handleDeleteClick(company)}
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
      <CompanyFormDialog
        isOpen={isFormOpen}
        onOpenChange={setIsFormOpen}
        onCompanyAction={fetchCompanies}
        company={editingCompany}
      />
      {deletingCompany && (
        <DeleteCompanyDialog
          isOpen={!!deletingCompany}
          onOpenChange={(isOpen) => !isOpen && setDeletingCompany(null)}
          companyId={deletingCompany.id}
          companyName={deletingCompany.name}
          onCompanyDeleted={fetchCompanies}
        />
      )}
    </Card>
  )
}
