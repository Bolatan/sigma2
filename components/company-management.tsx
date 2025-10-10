"use client"

import { useState, useEffect } from "react"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { MoreHorizontal, ChevronDown } from "lucide-react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import { CompanyFormDialog } from "./company-form-dialog"
import { DeleteCompanyDialog } from "./delete-company-dialog"

type Survey = {
  title: string
}

type Company = {
  id: string
  name: string
  created_at: string
  surveys: Survey[]
}

interface CompanyManagementProps {
  companies: Company[]
}

export function CompanyManagement({ companies: initialCompanies }: CompanyManagementProps) {
  const [companies, setCompanies] = useState<Company[]>(initialCompanies || [])
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [editingCompany, setEditingCompany] = useState<Company | null>(null)
  const [deletingCompany, setDeletingCompany] = useState<Company | null>(null)
  const supabase = createClient()

  const fetchCompanies = async () => {
    try {
      const { data, error } = await supabase
        .from("teams")
        .select("id, name, created_at, surveys(title)")

      if (error) throw error
      if (data) setCompanies(data as Company[])
    } catch (error) {
      console.error("Error fetching companies:", error)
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
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Created At</TableHead>
                <TableHead>Surveys</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {companies.map((company) => (
                <Collapsible asChild key={company.id}>
                  <>
                    <TableRow>
                      <TableCell>{company.name}</TableCell>
                      <TableCell>{new Date(company.created_at).toLocaleDateString()}</TableCell>
                      <TableCell>
                        <CollapsibleTrigger asChild>
                          <Button variant="ghost" size="sm" disabled={!company.surveys || company.surveys.length === 0}>
                            <span className="mr-2">
                              {company.surveys?.length || 0} survey(s)
                            </span>
                            <ChevronDown className="h-4 w-4" />
                            <span className="sr-only">Toggle</span>
                          </Button>
                        </CollapsibleTrigger>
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
                            <DropdownMenuItem onClick={() => handleEditClick(company)}>
                              Edit
                            </DropdownMenuItem>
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
                    <CollapsibleContent asChild>
                      <tr className="bg-muted/50">
                        <TableCell colSpan={4} className="p-0">
                          <div className="p-4">
                            <h4 className="font-semibold mb-2">
                              Assigned Surveys:
                            </h4>
                            {company.surveys && company.surveys.length > 0 ? (
                              <ul className="list-disc pl-5">
                                {company.surveys.map((survey, index) => (
                                  <li key={index}>{survey.title}</li>
                                ))}
                              </ul>
                            ) : (
                              <p className="text-sm text-muted-foreground">
                                No surveys assigned to this company yet.
                              </p>
                            )}
                          </div>
                        </TableCell>
                      </tr>
                    </CollapsibleContent>
                  </>
                </Collapsible>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
      <CompanyFormDialog
        isOpen={isFormOpen}
        onOpenChange={setIsFormOpen}
        onCompanyAction={() => {
          // After a company is added or edited, we can assume the data is stale
          // and should be refetched.
          // In a real-world app, you might want to optimistic-update the UI
          // or just refetch the data from the server.
          // For now, we'll just log a message.
          console.log("Company action complete, consider refetching data.")
        }}
        company={editingCompany}
      />
      {deletingCompany && (
        <DeleteCompanyDialog
          isOpen={!!deletingCompany}
          onOpenChange={(isOpen) => !isOpen && setDeletingCompany(null)}
          companyId={deletingCompany.id}
          companyName={deletingCompany.name}
          onCompanyDeleted={() => {
            // Similar to the form dialog, we'll just log a message for now.
            console.log("Company deleted, consider refetching data.")
          }}
        />
      )}
    </Card>
  )
}
