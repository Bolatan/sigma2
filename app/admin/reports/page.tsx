import { cookies } from "next/headers";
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
  const cookieStore = cookies();
  const supabase = createClient(cookieStore);

  const { data: reports, error } = await supabase
    .from("reports")
    .select("*, company:companies(name), survey:surveys(title)")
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
              <TableHead>Survey</TableHead>
              <TableHead>Company</TableHead>
              <TableHead>Report Type</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Created At</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {reports?.map((report) => (
              <TableRow key={report.id}>
                <TableCell>{report.survey?.title}</TableCell>
                <TableCell>{report.company?.name}</TableCell>
                <TableCell>{report.report_type}</TableCell>
                <TableCell>
                  <Badge>{report.status}</Badge>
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