"use server"

import { createClient } from "@/lib/supabase/server"
import { logUserAction } from "@/lib/server/audit-log"
import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"

export async function loginWithPassword(identifier, password) {
  const supabase = await createClient()

  if (process.env.NEXT_PUBLIC_SUPABASE_URL === 'https://placeholder.supabase.co' || !process.env.NEXT_PUBLIC_SUPABASE_URL) {
    return { success: false, error: "Authentication service is not configured. Please check environment variables." }
  }

  try {
    const trimmedIdentifier = identifier.trim()
    let email: string
    if (!trimmedIdentifier.includes("@")) {
      const { data: foundEmail, error: rpcError } = await supabase.rpc(
        "get_email_for_username",
        { p_username: trimmedIdentifier }
      )

      if (rpcError || !foundEmail) {
        throw new Error("User not found")
      }
      email = foundEmail
    } else {
      email = trimmedIdentifier
    }

    const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
      email: email,
      password,
    })

    if (signInError) {
      await logUserAction("login_failure", {
        identifier,
        error: signInError.message,
      })
      throw signInError
    }
    if (!signInData.user) {
       await logUserAction("login_failure", {
        identifier,
        error: "User not found after sign in.",
      })
      throw new Error("User not found after sign in.")
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", signInData.user.id)
      .single()

    if (profileError) {
      await logUserAction("login_failure", {
        user_id: signInData.user.id,
        error: "Profile not found.",
      })
      throw new Error("Your account is not fully set up. Please contact support.")
    }

    await logUserAction("login_success", { user_id: signInData.user.id })

    const userRole = profile?.role
    const roleRedirects: { [key: string]: string } = {
      admin: "/admin",
      agent: "/agent",
    }
    // Default to client dashboard for any non-admin/agent role
    const redirectUrl = userRole && roleRedirects[userRole] ? roleRedirects[userRole] : "/client/dashboard"
    return { success: true, redirectUrl }
  } catch (error: unknown) {
    return { success: false, error: error instanceof Error ? error.message : "An error occurred" }
  }
}

export async function logout() {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (user) {
      await logUserAction("logout", { user_id: user.id })
    }
    await supabase.auth.signOut()
  } catch (error) {
    console.error("Error logging out:", error)
    // Even if there's an error, we still want to try to redirect the user
  }
  redirect("/auth/login")
}