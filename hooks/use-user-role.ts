"use client"

import { useState, useEffect } from "react"
import { createClient } from "@/lib/supabase/client"

type UserRole = "admin" | "agent" | "client" | null

export function useUserRole() {
  const [role, setRole] = useState<UserRole>(null)
  const [loading, setLoading] = useState(true)
  const supabase = createClient()

  useEffect(() => {
    async function fetchUserRole() {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser()
        if (user) {
          // The role is stored in user_metadata
          const userRole = user.user_metadata?.role as UserRole
          setRole(userRole || null)
        }
      } catch (error) {
        console.error("Error fetching user role:", error)
        setRole(null)
      } finally {
        setLoading(false)
      }
    }

    fetchUserRole()
  }, [supabase.auth])

  return { role, loading }
}