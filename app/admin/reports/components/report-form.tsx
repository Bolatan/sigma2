"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { createClient } from "@/lib/supabase/client";
import { generateExcelReport, generatePdfReport, generatePptxReport } from "../actions";
import { toast } from "sonner";

const reportFormSchema = z.object({
  surveyId: z.string().uuid("Please select a survey."),
  companyId: z.string().uuid("Please select a company."),
  reportType: z.enum(["pdf", "pptx", "excel"]),
});

type ReportFormValues = z.infer<typeof reportFormSchema>;

export function ReportForm({ closeDialog }: { closeDialog: () => void }) {
  const [surveys, setSurveys] = useState<{ id: string; title: string }[]>([]);
  const [companies, setCompanies] = useState<{ id: string; name: string }[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const supabase = createClient();

  useEffect(() => {
    const fetchData = async () => {
      const { data: surveysData, error: surveysError } = await supabase
        .from("surveys")
        .select("id, title");
      if (surveysError) toast.error("Failed to fetch surveys");
      else setSurveys(surveysData);

      const { data: companiesData, error: companiesError } = await supabase
        .from("companies")
        .select("id, name");
      if (companiesError) toast.error("Failed to fetch companies");
      else setCompanies(companiesData);
    };
    fetchData();
  }, [supabase]);

  const form = useForm<ReportFormValues>({
    resolver: zodResolver(reportFormSchema),
    defaultValues: {
      reportType: "pdf",
    },
  });

  const onSubmit = async (values: ReportFormValues) => {
    setIsGenerating(true);
    toast.info("Generating report... This may take a moment.");

    try {
      let blob;
      let fileName = "report";

      const reportConfig = {
        survey_id: values.surveyId,
        company_id: values.companyId,
      };

      if (values.reportType === "pdf") {
        blob = await generatePdfReport(reportConfig);
        fileName += ".pdf";
      } else if (values.reportType === "pptx") {
        blob = await generatePptxReport(reportConfig);
        fileName += ".pptx";
      } else if (values.reportType === "excel") {
        const result = await generateExcelReport(values.surveyId);
        if (result.error) throw new Error(result.error);

        // Convert base64 to blob for download
        const byteCharacters = atob(result.fileContent!);
        const byteNumbers = new Array(byteCharacters.length);
        for (let i = 0; i < byteCharacters.length; i++) {
            byteNumbers[i] = byteCharacters.charCodeAt(i);
        }
        const byteArray = new Uint8Array(byteNumbers);
        blob = new Blob([byteArray], {type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
        fileName = result.fileName!;
      }

      if (blob) {
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.URL.revokeObjectURL(url);
        toast.success("Report generated successfully!");
        closeDialog();
      }

    } catch (error) {
      toast.error(`Failed to generate report: ${error instanceof Error ? error.message : "Unknown error"}`);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <FormField
            control={form.control}
            name="surveyId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Survey</FormLabel>
                <Select onValueChange={field.onChange} defaultValue={field.value}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="Select a survey" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {surveys.map((s) => (<SelectItem key={s.id} value={s.id}>{s.title}</SelectItem>))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="companyId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Company</FormLabel>
                <Select onValueChange={field.onChange} defaultValue={field.value}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="Select a company" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {companies.map((c) => (<SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="reportType"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Format</FormLabel>
                <Select onValueChange={field.onChange} defaultValue={field.value}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="Select format" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="pdf">PDF</SelectItem>
                    <SelectItem value="pptx">PPTX</SelectItem>
                    <SelectItem value="excel">Excel</SelectItem>
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <div className="flex justify-end gap-2 pt-4">
          <Button type="button" variant="ghost" onClick={closeDialog}>Cancel</Button>
          <Button type="submit" disabled={isGenerating}>
            {isGenerating ? "Generating..." : "Generate Report"}
          </Button>
        </div>
      </form>
    </Form>
  );
}