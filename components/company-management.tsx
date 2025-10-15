"use client"

import { useState, useEffect, Fragment } from "react"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { MoreHorizontal, ChevronDown, ChevronRight } from "lucide-react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { CompanyFormDialog } from "./company-form-dialog"
import { DeleteCompanyDialog } from "./delete-company-dialog"

type Company = {
  id: string;
  name: string;
  created_at: string;
  clients: {
    id: string;
    full_name: string | null;
    email: string | undefined;
  }[];
  surveys: {
    id: string;
    title: string;
  }[];
};

export function CompanyManagement() {
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingCompany, setEditingCompany] = useState<Company | null>(null);
  const [deletingCompany, setDeletingCompany] = useState<Company | null>(null);
  const [expandedCompanyId, setExpandedCompanyId] = useState<string | null>(
    null
  );
  const supabase = createClient();

  useEffect(() => {
    fetchCompanies();
  }, []);

  const fetchCompanies = async () => {
    try {
      setLoading(true);
      const { data: companiesData, error: companiesError } = await supabase
        .from("companies")
        .select("id, name, created_at");

      if (companiesError) throw companiesError;

      const companyIds = companiesData.map((c) => c.id);

      const { data: profilesData, error: profilesError } = await supabase
        .from("profiles")
        .select("id, company_id, full_name, email")
        .in("company_id", companyIds);

      if (profilesError) throw profilesError;

      // --- Fetch company_surveys linking table ---
      const { data: companySurveysData, error: companySurveysError } = await supabase
        .from("company_surveys")
        .select("company_id, survey_id")
        .in("company_id", companyIds);

      if (companySurveysError) throw companySurveysError;

      const surveyIds = [...new Set(companySurveysData.map((cs) => cs.survey_id))];

      // --- Fetch surveys ---
      let surveysData: { id: string; title: string }[] = [];
      if (surveyIds.length > 0) {
        const { data, error: surveysError } = await supabase
          .from("surveys")
          .select("id, title")
          .in("id", surveyIds);
        if (surveysError) throw surveysError;
        surveysData = data;
      }

      const companiesWithDetails = companiesData.map((company) => {
        const clients = profilesData.filter(
          (profile) => profile.company_id === company.id
        );
        const companySurveyIds = companySurveysData
          .filter((cs) => cs.company_id === company.id)
          .map((cs) => cs.survey_id);
        const surveys = surveysData.filter((survey) =>
          companySurveyIds.includes(survey.id)
        );

        return {
          ...company,
          clients,
          surveys,
        };
      });

      setCompanies(companiesWithDetails as any);
    } catch (error) {
      console.error("Error fetching company details:", error);
    } finally {
      setLoading(false);
    }
  };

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

  const handleExpandClick = (companyId: string) => {
    setExpandedCompanyId(expandedCompanyId === companyId ? null : companyId)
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
                <TableHead style={{ width: "50px" }} />
                <TableHead>Name</TableHead>
                <TableHead>Created At</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {companies.map((company) => (
                <Fragment key={company.id}>
                  <TableRow>
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleExpandClick(company.id)}
                        disabled={
                          (!company.clients || company.clients.length === 0) &&
                          (!company.surveys || company.surveys.length === 0)
                        }
                      >
                        {(company.clients?.length > 0 || company.surveys?.length > 0) ? (
                          expandedCompanyId === company.id ? (
                            <ChevronDown className="h-4 w-4" />
                          ) : (
                            <ChevronRight className="h-4 w-4" />
                          )
                        ) : null}
                      </Button>
                    </TableCell>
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
                  {expandedCompanyId === company.id && (
                    <TableRow>
                      <TableCell colSpan={4}>
                        <div className="p-4 bg-muted/50 grid grid-cols-2 gap-4">
                          <div>
                            <h4 className="font-semibold mb-2">Clients</h4>
                            {company.clients && company.clients.length > 0 ? (
                              <ul className="list-disc pl-5">
                                {company.clients.map((client) => (
                                  <li key={client.id}>
                                    {client.full_name} ({client.email})
                                  </li>
                                ))}
                              </ul>
                            ) : (
                              <p>No clients assigned.</p>
                            )}
                          </div>
                          <div>
                            <h4 className="font-semibold mb-2">Surveys</h4>
                            {company.surveys && company.surveys.length > 0 ? (
                              <ul className="list-disc pl-5">
                                {company.surveys.map((survey) => (
                                  <li key={survey.id}>{survey.title}</li>
                                ))}
                              </ul>
                            ) : (
                              <p>No surveys assigned.</p>
                            )}
                          </div>
                        </div>
                      </TableCell>
                    </TableRow>
                  )}
                </Fragment>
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
