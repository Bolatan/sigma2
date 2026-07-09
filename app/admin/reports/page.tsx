import { createClient } from "@/lib/supabase/server";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { CreateReportButton } from "./components/create-report-button";

export default async function ReportsPage() {
  const supabase = await createClient();

  const { data: reports, error } = await supabase
    .from("scheduled_reports")
    .select("*, survey:surveys(title, company:companies(name))")
    .order("created_at", { ascending: false });

  if (error) {
    return <div>Error loading reports: {error.message}</div>;
  }

  return (
    <div className="container mx-auto py-8">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold">Generated Reports</h1>
        <CreateReportButton />
      </div>
      <div className="border rounded-lg">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Title</TableHead>
              <TableHead>Survey(s)</TableHead>
              <TableHead>Format</TableHead>
              <TableHead>Schedule</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Created At</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {reports?.map((report) => (
              <TableRow key={report.id}>
                <TableCell>{report.title}</TableCell>
                <TableCell>{report.survey_ids?.join(", ")}</TableCell>
                <TableCell>{report.format}</TableCell>
                <TableCell>{report.schedule}</TableCell>
                <TableCell>
                  <Badge>{report.is_active ? "Active" : "Inactive"}</Badge>
                </TableCell>
                <TableCell>
                  {new Date(report.created_at).toLocaleString()}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}