"use client"

import { useState, useEffect, useTransition } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Save, Globe } from "lucide-react"
import { getSettings, updateSettings } from "@/app/admin/settings/actions"
import { toast } from "sonner"

type Settings = {
  site_title: string
  allow_registration: boolean
}

export function PlatformSettings() {
  const [settings, setSettings] = useState<Settings>({
    site_title: "",
    allow_registration: false,
  })
  const [isPending, startTransition] = useTransition()
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    async function loadSettings() {
      setIsLoading(true)
      try {
        const fetchedSettings = await getSettings()
        if (fetchedSettings) {
          setSettings({
            site_title: fetchedSettings.site_title || "Marketing Survey App",
            allow_registration: fetchedSettings.allow_registration || false,
          })
        }
      } catch (error) {
        console.error("Error loading settings:", error)
        toast.error("Could not load platform settings.")
      } finally {
        setIsLoading(false)
      }
    }
    loadSettings()
  }, [])

  const handleSave = async () => {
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
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Platform Settings</h2>
          <p className="text-muted-foreground">Configure global platform settings and preferences</p>
        </div>
        <Button onClick={handleSave} disabled={isPending}>
          <Save className="w-4 h-4 mr-2" />
          {isPending ? "Saving..." : "Save Changes"}
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Globe className="w-5 h-5" />
            General Settings
          </CardTitle>
          <CardDescription>Basic platform configuration</CardDescription>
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
      </Card>
    </div>
  )
}
