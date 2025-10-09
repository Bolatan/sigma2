"use client"

import { useState, useEffect, useTransition, Suspense } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Save, Globe, FileText } from "lucide-react"
import { getSettings, updateSettings } from "@/app/admin/settings/actions"
import { toast } from "sonner"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ReportSettingsForm } from "@/components/report-settings-form"
import { createClient } from "@/lib/supabase/client"

type Settings = {
  site_title: string
  allow_registration: boolean
}

type Company = {
    id: string;
    name: string;
}

export function PlatformSettings() {
  const [settings, setSettings] = useState<Settings>({
    site_title: "",
    allow_registration: false,
  })
  const [companies, setCompanies] = useState<Company[]>([]);
  const [isPending, startTransition] = useTransition()
  const [isLoading, setIsLoading] = useState(true)
  const supabase = createClient();

  useEffect(() => {
    async function loadData() {
      setIsLoading(true)
      try {
        const settingsPromise = getSettings();
        const companiesPromise = supabase.from("companies").select("id, name").order("name");

        const [settingsResult, { data: companiesData, error: companiesError }] = await Promise.all([
            settingsPromise,
            companiesPromise
        ]);

        if (settingsResult) {
          setSettings({
            site_title: settingsResult.site_title || "Marketing Survey App",
            allow_registration: settingsResult.allow_registration || false,
          })
        } else {
            toast.error("Could not load platform settings.");
        }

        if (companiesError) {
            toast.error("Failed to load companies.");
        } else {
            setCompanies(companiesData || []);
        }

      } catch (error) {
        console.error("Error loading settings data:", error)
        toast.error("Could not load settings data.")
      } finally {
        setIsLoading(false)
      }
    }
    loadData()
  }, [supabase])

  const handleSaveGeneralSettings = async () => {
    startTransition(async () => {
      const formData = new FormData()
      formData.append("site_title", settings.site_title)
      formData.append("allow_registration", String(settings.allow_registration))

      const result = await updateSettings(formData)
      if (result.success) {
        toast.success(result.message)
      } else {
        toast.error(result.message)
      }
    })
  }

  if (isLoading) {
    return <div>Loading settings...</div>
  }

  return (
    <div className="space-y-6">
       <div>
          <h2 className="text-2xl font-bold">Platform Settings</h2>
          <p className="text-muted-foreground">Configure global platform settings and preferences</p>
        </div>

        <Tabs defaultValue="general">
            <TabsList className="grid w-full grid-cols-2 max-w-md">
                <TabsTrigger value="general">General</TabsTrigger>
                <TabsTrigger value="reporting">Reporting</TabsTrigger>
            </TabsList>

            <TabsContent value="general" className="mt-6">
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            <Globe className="w-5 h-5" />
                            General Settings
                        </CardTitle>
                        <CardDescription>Basic platform configuration. Changes here might require a page refresh to be visible across the app.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="grid gap-2">
                            <Label htmlFor="siteName">Site Name</Label>
                            <Input
                            id="siteName"
                            value={settings.site_title}
                            onChange={(e) => setSettings({ ...settings, site_title: e.target.value })}
                            />
                        </div>
                        <div className="flex items-center justify-between">
                            <div className="space-y-0.5">
                                <Label>Allow User Registration</Label>
                                <p className="text-sm text-muted-foreground">Allow new users to register accounts</p>
                            </div>
                            <Switch
                            checked={settings.allow_registration}
                            onCheckedChange={(checked) => setSettings({ ...settings, allow_registration: checked })}
                            />
                        </div>
                    </CardContent>
                    <div className="flex justify-end p-6 pt-0">
                         <Button onClick={handleSaveGeneralSettings} disabled={isPending}>
                            <Save className="w-4 h-4 mr-2" />
                            {isPending ? "Saving..." : "Save General Settings"}
                        </Button>
                    </div>
                </Card>
            </TabsContent>

            <TabsContent value="reporting" className="mt-6">
                 <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            <FileText className="w-5 h-5" />
                            Report Customization
                        </CardTitle>
                        <CardDescription>Configure default report sections for each company. These selections will be used as the default when generating new reports.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <Suspense fallback={<div>Loading...</div>}>
                            <ReportSettingsForm companies={companies} />
                        </Suspense>
                    </CardContent>
                </Card>
            </TabsContent>
        </Tabs>
    </div>
  )
}
