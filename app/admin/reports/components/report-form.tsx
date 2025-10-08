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
import { Textarea } from "@/components/ui/textarea";
import { createClient } from "@/lib/supabase/client";
import { generatePdfReport, generatePptxReport } from "../actions";
import { toast } from "sonner";

const reportFormSchema = z.object({
  surveyId: z.string().uuid("Please select a survey."),
  companyId: z.string().uuid("Please select a company."),
  reportType: z.enum(["pdf", "pptx"]),
  studyOverview: z.string().min(1),
  respondentProfile: z.string().min(1),
  executiveSummary: z.string().min(1),
  brandAwareness: z.string().min(1),
  brandUsage: z.string().min(1),
  customerSatisfaction: z.string().min(1),
  challenges: z.string().min(1),
  outletDynamics: z.string().min(1),
  productStocking: z.string().min(1),
  supplyMethods: z.string().min(1),
  tradeMargins: z.string().min(1),
  tradeLifecycle: z.string().min(1),
  purchaseDrivers: z.string().min(1),
  marketingChannels: z.string().min(1),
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
      studyOverview: "",
      respondentProfile: "",
      executiveSummary: "",
      brandAwareness: "",
      brandUsage: "",
      customerSatisfaction: "",
      challenges: "",
      outletDynamics: "",
      productStocking: "",
      supplyMethods: "",
      tradeMargins: "",
      tradeLifecycle: "",
      purchaseDrivers: "",
      marketingChannels: "",
    },
  });

  const onSubmit = async (values: ReportFormValues) => {
    setIsGenerating(true);
    toast.info("Generating report... This may take a moment.");

    const reportConfig = {
      survey_id: values.surveyId,
      company_id: values.companyId,
      editable_sections: {
        "Study Overview": values.studyOverview,
        "Respondent Profile": values.respondentProfile,
        "Executive Summary": values.executiveSummary,
        "Brand Awareness & Perception": values.brandAwareness,
        "Brand Usage & Purchase Behavior": values.brandUsage,
        "Customer Satisfaction & Loyalty Metrics": values.customerSatisfaction,
        "Challenges and Improvement Opportunities": values.challenges,
        "Outlet Dynamics": values.outletDynamics,
        "Product Stocking, Restocking Behavior": values.productStocking,
        "Supply Methods and Barriers": values.supplyMethods,
        "Trade Margins & Pricing": values.tradeMargins,
        "Trade Customer Lifecycle & Support": values.tradeLifecycle,
        "Drivers of Purchase": values.purchaseDrivers,
        "Marketing Channels and Awareness Source": values.marketingChannels,
      },
    };

    try {
      let blob;
      let fileName;

      if (values.reportType === "pdf") {
        blob = await generatePdfReport(reportConfig);
        fileName = "report.pdf";
      } else {
        blob = await generatePptxReport(reportConfig);
        fileName = "report.pptx";
      }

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
    } catch (error) {
      toast.error(`Failed to generate report: ${error instanceof Error ? error.message : "Unknown error"}`);
    } finally {
      setIsGenerating(false);
    }
  };

  const renderTextarea = (name: keyof ReportFormValues, label: string, placeholder: string) => (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{label}</FormLabel>
          <FormControl>
            <Textarea placeholder={placeholder} {...field} />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );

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
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <h3 className="text-lg font-medium border-b pb-2">Standard Reporting Sections</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
          {renderTextarea("studyOverview", "Study Overview", "Project name, background, objectives, methodology")}
          {renderTextarea("respondentProfile", "Respondent Profile", "Location, gender, age, occupation, income, outlet type")}
          {renderTextarea("executiveSummary", "Executive Summary", "Key highlights and topline insights")}
        </div>

        <h3 className="text-lg font-medium border-b pb-2">Core Insight Areas</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
          {renderTextarea("brandAwareness", "Brand Awareness & Perception", "e.g., Spontaneous vs. Aided Awareness, Brand Image Attributes")}
          {renderTextarea("brandUsage", "Brand Usage & Purchase Behavior", "e.g., Penetration, Frequency, Share of Wallet, Switching Behavior")}
          {renderTextarea("customerSatisfaction", "Customer Satisfaction & Loyalty Metrics", "e.g., NPS, CSAT, Likelihood to Recommend/Repurchase")}
          {renderTextarea("challenges", "Challenges and Improvement Opportunities", "e.g., Pain Points, Unmet Needs, Competitive Gaps")}
          {renderTextarea("outletDynamics", "Outlet Dynamics", "e.g., Channel Performance, Shopper Missions, Merchandising Effectiveness")}
          {renderTextarea("productStocking", "Product Stocking, Restocking Behavior", "e.g., SKU availability, out-of-stocks, inventory levels")}
          {renderTextarea("supplyMethods", "Supply Methods and Barriers", "e.g., Direct vs. Distributor, ordering process, delivery challenges")}
          {renderTextarea("tradeMargins", "Trade Margins & Pricing", "e.g., Retailer markup, promotional pricing, price sensitivity")}
          {renderTextarea("tradeLifecycle", "Trade Customer Lifecycle & Support", "e.g., Onboarding, training, relationship management")}
          {renderTextarea("purchaseDrivers", "Drivers of Purchase", "e.g., Key Decision Factors, Influence of Promotions/POSM")}
          {renderTextarea("marketingChannels", "Marketing Channels and Awareness Source", "e.g., Effectiveness of TV, Radio, Digital, Word-of-Mouth")}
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