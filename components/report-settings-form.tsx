"use client";

import { useState, useEffect, useTransition } from "react";
import { useForm, Controller } from "react-hook-form";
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
import { getReportConfiguration, saveReportConfiguration } from "@/app/admin/settings/actions";
import { sectionTitleMap } from "@/lib/utils";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

const reportSettingsSchema = z.object({
  companyId: z.string().uuid("Please select a company."),
  sections: z.array(z.string()).refine((value) => value.some((item) => item), {
    message: "You have to select at least one section.",
  }),
});

type ReportSettingsFormValues = z.infer<typeof reportSettingsSchema>;

const allSections = Object.keys(sectionTitleMap);

interface ReportSettingsFormProps {
  companies: { id: string; name: string }[];
}

export function ReportSettingsForm({ companies }: ReportSettingsFormProps) {
  const [selectedCompanyId, setSelectedCompanyId] = useState<string | null>(null);
  const [isFetchingConfig, setIsFetchingConfig] = useState(false);
  const [isPending, startTransition] = useTransition();

  const form = useForm<ReportSettingsFormValues>({
    resolver: zodResolver(reportSettingsSchema),
    defaultValues: {
      companyId: "",
      sections: [],
    },
  });

  const companyIdWatcher = form.watch("companyId");

  useEffect(() => {
    if (companyIdWatcher) {
      setIsFetchingConfig(true);
      setSelectedCompanyId(companyIdWatcher);
      getReportConfiguration(companyIdWatcher)
        .then((data) => {
          if (data) {
            form.setValue("sections", data.sections, { shouldValidate: true });
          } else {
            // If no config exists, select all sections by default
            form.setValue("sections", allSections, { shouldValidate: true });
          }
        })
        .catch(() => {
          toast.error("Failed to fetch report configuration.");
          form.setValue("sections", allSections);
        })
        .finally(() => {
          setIsFetchingConfig(false);
        });
    } else {
      setSelectedCompanyId(null);
      form.reset({ companyId: "", sections: [] });
    }
  }, [companyIdWatcher, form]);

  const onSubmit = (values: ReportSettingsFormValues) => {
    startTransition(async () => {
      toast.info("Saving configuration...");
      const result = await saveReportConfiguration(values.companyId, values.sections);
      if (result.success) {
        toast.success("Configuration saved successfully!");
      } else {
        toast.error(`Failed to save: ${result.error}`);
      }
    });
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
        <div className="space-y-6">
            <FormField
              control={form.control}
              name="companyId"
              render={({ field }) => (
                <FormItem className="max-w-sm">
                  <FormLabel>Company</FormLabel>
                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select a company to configure" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {companies.map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            {selectedCompanyId && (
              <FormField
                control={form.control}
                name="sections"
                render={() => (
                  <FormItem>
                    <div className="mb-4">
                      <FormLabel className="text-base">Report Sections</FormLabel>
                      <FormDescription>
                        Select the default sections to include in reports for this company.
                      </FormDescription>
                    </div>
                    {isFetchingConfig ? (
                        <div className="flex items-center space-x-2">
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            <span>Loading sections...</span>
                        </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {allSections.map((item) => (
                          <FormField
                            key={item}
                            control={form.control}
                            name="sections"
                            render={({ field }) => {
                              return (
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
                              );
                            }}
                          />
                        ))}
                      </div>
                    )}
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}
        </div>

        {selectedCompanyId && (
          <div className="flex justify-end">
            <Button type="submit" disabled={isPending || isFetchingConfig}>
              {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save Configuration
            </Button>
          </div>
        )}
      </form>
    </Form>
  );
}