'use client'

import { useFormState } from 'react-dom'
import { updateSettings } from '@/app/admin/settings/actions'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'

export function SettingsForm({ settings }: { settings: Record<string, any> }) {
  const [state, formAction] = useFormState(updateSettings, { success: false, message: '' })

  return (
    <form action={formAction} className="space-y-6">
      <div>
        <Label htmlFor="site_title">Site Title</Label>
        <Input id="site_title" name="site_title" defaultValue={settings.site_title} />
      </div>
      <div>
        <Label htmlFor="logo_url">Logo URL</Label>
        <Input id="logo_url" name="logo_url" defaultValue={settings.logo_url} />
      </div>
      <div>
        <Label htmlFor="primary_color">Primary Color</Label>
        <Input id="primary_color" name="primary_color" defaultValue={settings.primary_color} />
      </div>
      <div className="flex items-center space-x-2">
        <Switch id="allow_registration" name="allow_registration" defaultChecked={settings.allow_registration} value="true" />
        <Label htmlFor="allow_registration">Allow Registration</Label>
      </div>
      <Button type="submit">Save Settings</Button>
      {state.message && <p>{state.message}</p>}
    </form>
  )
}
