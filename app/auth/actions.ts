"use server"

import { createClient } from "@/lib/supabase/server"
import { logUserAction } from "@/lib/server/audit-log"
import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"

export async function loginWithPassword(identifier, password) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (
    !supabaseUrl ||
    !supabaseAnonKey ||
    supabaseUrl === 'placeholder' ||
    supabaseUrl.includes('placeholder') ||
    supabaseAnonKey === 'placeholder' ||
    supabaseAnonKey.includes('placeholder')
  ) {
    return {
      success: false,
      error: "Supabase is not configured yet. If this app is hosted on Vercel, please ensure NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY are set in your Vercel environment variables, and then trigger a new deployment for them to take effect."
    }
  }

  const supabase = await createClient()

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
    const message = error instanceof Error ? error.message : "An error occurred"
    if (
      message.toLowerCase().includes("fetch failed") ||
      message.toLowerCase().includes("networkerror") ||
      message.toLowerCase().includes("failed to fetch")
    ) {
      return {
        success: false,
        error: "Database connection failed (fetch failed). Please verify that the NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY values configured in Vercel are correct and matching your Supabase project settings. If you just updated them, remember to trigger a fresh redeploy in Vercel."
      }
    }
    return { success: false, error: message }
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