"use client"

import { useEffect, useState } from "react"
import { createClient } from "@/lib/supabase/client"
import { User } from "lucide-react"
import { User as AuthUser } from "@supabase/supabase-js"

interface Profile {
  full_name: string
  role: string
  companies: { name: string } | null
}

export function UserProfile() {
  const [profile, setProfile] = useState<Profile | null>(null)
  const [user, setUser] = useState<AuthUser | null>(null)
  const [loading, setLoading] = useState(true)
  const supabase = createClient()

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser()
        setUser(user)

        if (user) {
          const { data, error } = await supabase
            .from("profiles")
            .select("full_name, role, companies!profiles_company_id_fkey(name)")
            .eq("id", user.id)
            .single()

          if (error && error.code !== 'PGRST116') {
            console.error("Error fetching user profile:", error)
          }

          if (data) setProfile(data)
        }
      } catch (error) {
        console.error("Error fetching user profile:", error)
      } finally {
        setLoading(false)
      }
    }

    fetchProfile()
  }, [])

  if (loading) {
    return <div className="text-sm text-muted-foreground">Loading...</div>
  }

  if (user) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <User className="w-4 h-4" />
        <span>
          {profile?.full_name || user.email}
          {profile?.role && ` (${profile.role})`}
        </span>
        {profile?.companies?.name && <span>- {profile.companies.name}</span>}
      </div>
    )
  }

  return null
}
