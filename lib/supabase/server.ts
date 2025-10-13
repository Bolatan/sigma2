import { createServerClient as createServerClientSSR, type CookieOptions } from "@supabase/ssr"
import { cookies } from "next/headers"
import { createClient as createClientJS } from "@supabase/supabase-js"

export const createClient = () => {
  const cookieStore = cookies()

  return createServerClientSSR(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) {
          return cookieStore.get(name)?.value
        },
        set(name: string, value: string, options: CookieOptions) {
          try {
            cookieStore.set({ name, value, ...options })
          } catch (error) {
            // The `set` method was called from a Server Component.
            // This can be ignored if you have middleware refreshing
            // user sessions.
          }
        },
        remove(name: string, options: CookieOptions) {
          try {
            cookieStore.set({ name, value: "", ...options })
          } catch (error) {
            // The `remove` method was called from a Server Component.
            // This can be ignored if you have middleware refreshing
            // user sessions.
          }
        },
      },
    }
  )
}

// This function is used for fetching global data where no user session is involved.
export const createServiceRoleClient = () => {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  // Guard against missing or placeholder environment variables during build.
  if (!supabaseUrl || !serviceRoleKey || serviceRoleKey.includes('placeholder')) {
    // console.warn("Service role client not initialized. Missing or placeholder environment variables.");
    return null;
  }

  // IMPORTANT: This client bypasses RLS and should be used with caution.
  // It's intended for server-side operations where admin privileges are required.
  return createClientJS(
    supabaseUrl,
    serviceRoleKey,
    {
      auth: {
        // This client should not be used for user-facing operations, so we disable
        // auto-refreshing the token.
        autoRefreshToken: false,
        // We also don't want to persist the session on the server.
        persistSession: false,
      },
    }
  )
}