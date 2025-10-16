"use client";

import { useEffect, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormDescription,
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
import { Checkbox } from "@/components/ui/checkbox";
import { RichTextEditor } from "@/components/rich-text-editor";
import { createClient } from "@/lib/supabase/client";
import { generateCustomReport, getPreviewReportData } from "../actions";
import { getReportConfiguration } from "@/app/admin/settings/actions";
import { sectionTitleMap } from "@/lib/utils";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

const allSections = Object.keys(sectionTitleMap);
const editableTextSections = ['executive_summary', 'recommendations'];

const reportFormSchema = z.object({
  surveyId: z.string().uuid("Please select a survey."),
  reportType: z.enum(["pdf", "pptx", "excel"], { required_error: "Please select a format." }),
  sections: z.array(z.string()).refine((value) => value.some((item) => item), {
    message: "You have to select at least one section.",
  }),
});

type ReportFormValues = z.infer<typeof reportFormSchema>;

type SurveyWithCompany = {
    id: string;
    title: string;
    company: { id: string; name: string } | null;
}

export function ReportForm({ closeDialog }: { closeDialog: () => void }) {
  const [surveys, setSurveys] = useState<SurveyWithCompany[]>([]);
  const [selectedSurvey, setSelectedSurvey] = useState<SurveyWithCompany | null>(null);
  const [isFetchingConfig, setIsFetchingConfig] = useState(false);
  const [isFetchingPreview, setIsFetchingPreview] = useState(false);
  const [isGenerating, startTransition] = useTransition();
  const [previewData, setPreviewData] = useState<any>(null);
  const [editableContent, setEditableContent] = useState<{[key: string]: string}>({});
  const supabase = createClient();

  useEffect(() => {
    const fetchSurveys = async () => {
      const { data: surveysData, error: surveysError } = await supabase
        .from("surveys")
        .select("id, title, company:companies(id, name)");
      if (surveysError) toast.error("Failed to fetch surveys");
      else setSurveys(surveysData as SurveyWithCompany[]);
    };
    fetchSurveys();
  }, [supabase]);

  const form = useForm<ReportFormValues>({
    resolver: zodResolver(reportFormSchema),
    defaultValues: {
      reportType: "pdf",
      sections: [],
    },
  });

  const surveyIdWatcher = form.watch("surveyId");

  useEffect(() => {
    const survey = surveys.find(s => s.id === surveyIdWatcher) || null;
    setSelectedSurvey(survey);

    if (survey?.company?.id) {
        setIsFetchingConfig(true);
        getReportConfiguration(survey.company.id)
            .then((data) => {
                if (data && data.sections.length > 0) {
                    form.setValue("sections", data.sections, { shouldValidate: true });
                } else {
                    form.setValue("sections", allSections, { shouldValidate: true });
                }
            })
            .catch(() => {
                toast.error("Failed to fetch report configuration. Using defaults.");
                form.setValue("sections", allSections);
            })
            .finally(() => {
                setIsFetchingConfig(false);
            });
    } else if (survey) {
        // Survey has no company, use all sections and don't fetch
        form.setValue("sections", allSections, { shouldValidate: true });
    } else {
        form.setValue("sections", [], { shouldValidate: true });
    }
  }, [surveyIdWatcher, surveys, form]);

  const sectionsWatcher = form.watch("sections");

  useEffect(() => {
    if (surveyIdWatcher && sectionsWatcher.length > 0) {
      const sectionsToFetch = sectionsWatcher.filter(s => editableTextSections.includes(s));
      if(sectionsToFetch.length === 0) {
        setEditableContent({});
        setPreviewData(null);
        return;
      };

      setIsFetchingPreview(true);
      getPreviewReportData(surveyIdWatcher, sectionsToFetch)
        .then(data => {
            setPreviewData(data);
            const initialContent: {[key: string]: string} = {};
            sectionsToFetch.forEach(section => {
                if (data[section]) {
                    initialContent[section] = data[section];
                }
            });
            setEditableContent(initialContent);
        })
        .catch(err => {
            toast.error("Failed to fetch preview content.");
            console.error(err);
        })
        .finally(() => {
            setIsFetchingPreview(false);
        });
    } else {
        setEditableContent({});
        setPreviewData(null);
    }
  }, [surveyIdWatcher, sectionsWatcher, form.setValue])


  const onSubmit = (values: ReportFormValues) => {
    startTransition(async () => {
        toast.info("Generating report... This may take a moment.");
        const result = await generateCustomReport(values.surveyId, values.sections, values.reportType, editableContent);

        if (result.error) {
            toast.error(`Failed to generate report: ${result.error}`);
            return;
        }

        if (result.fileContent && result.fileName && result.mimeType) {
            try {
                const byteCharacters = atob(result.fileContent);
                const byteNumbers = new Array(byteCharacters.length);
                for (let i = 0; i < byteCharacters.length; i++) {
                    byteNumbers[i] = byteCharacters.charCodeAt(i);
                }
                const byteArray = new Uint8Array(byteNumbers);
                const blob = new Blob([byteArray], { type: result.mimeType });

                const url = window.URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = result.fileName;
                document.body.appendChild(a);
                a.click();
                a.remove();
                window.URL.revokeObjectURL(url);
                toast.success("Report generated successfully!");
                closeDialog();
            } catch (e) {
                toast.error("Failed to download the generated file.");
                console.error("Download error:", e);
            }
        }
    });
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
                {selectedSurvey?.company && (
                    <FormDescription>
                        Company: {selectedSurvey.company.name}
                    </FormDescription>
                )}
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

        {selectedSurvey && (
            <FormField
                control={form.control}
                name="sections"
                render={() => (
                <FormItem>
                    <div className="mb-4">
                        <FormLabel className="text-base">Report Sections</FormLabel>
                        <FormDescription>
                            Select the sections to include in the report.
                        </FormDescription>
                    </div>
                    {isFetchingConfig ? (
                        <div className="flex items-center space-x-2">
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            <span>Loading default sections...</span>
                        </div>
                    ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {allSections.map((item) => (
                        <FormField
                            key={item}
                            control={form.control}
                            name="sections"
                            render={({ field }) => (
                                <FormItem
                                    key={item}
                                    className="flex flex-row items-start space-x-3 space-y-0"
                                >
                                    <FormControl>
                                    <Checkbox
                                        checked={field.value?.includes(item)}
                                        onCheckedChange={(checked) => {
                                        return checked
                                            ? field.onChange([...field.value, item])
                                            : field.onChange(
                                                field.value?.filter(
                                                (value) => value !== item
                                                )
                                            );
                                        }}
                                    />
                                    </FormControl>
                                    <FormLabel className="font-normal">
                                    {sectionTitleMap[item]}
                                    </FormLabel>
                                </FormItem>
                            )}
                        />
                        ))}
                    </div>
                    )}
                    <FormMessage />
                </FormItem>
                )}
            />
        )}

        {sectionsWatcher.length > 0 && (
          <div className="space-y-4 pt-4">
            <h3 className="text-lg font-medium">Content Customization</h3>
             {isFetchingPreview && (
                <div className="flex items-center space-x-2">
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    <span>Loading editable content...</span>
                </div>
            )}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-h-[40vh] overflow-y-auto p-2 border rounded-md">
                {sectionsWatcher.map((sectionKey) => (
                    <div key={sectionKey} className="space-y-2 p-2 rounded-md bg-slate-50/50">
                        <FormLabel className="text-base">{sectionTitleMap[sectionKey]}</FormLabel>
                        {editableTextSections.includes(sectionKey) ? (
                             <RichTextEditor
                                placeholder={`Enter content for ${sectionTitleMap[sectionKey]}...`}
                                value={editableContent[sectionKey] || ''}
                                onChange={(value) => setEditableContent(prev => ({...prev, [sectionKey]: value}))}
                            />
                        ) : (
                            <div className="p-3 text-sm text-gray-600 border rounded-md bg-gray-100 h-full">
                                This section's content is auto-generated and will be included in the report.
                            </div>
                        )}
                    </div>
                ))}
            </div>
          </div>
        )}

        <div className="flex justify-end gap-2 pt-4">
          <Button type="button" variant="ghost" onClick={closeDialog}>Cancel</Button>
          <Button type="submit" disabled={isGenerating || isFetchingConfig || isFetchingPreview || !selectedSurvey}>
            {isGenerating ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Generating...</> : "Generate Report"}
          </Button>
        </div>
      </form>
    </Form>
  );
}