import { createServerClient, type CookieOptions } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'


export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) {
          return request.cookies.get(name)?.value
        },
        set(name: string, value: string, options: CookieOptions) {
          request.cookies.set({
            name,
            value,
            ...options,
          })
          response = NextResponse.next({
            request: {
              headers: request.headers,
            },
          })
          response.cookies.set({
            name,
            value,
            ...options,
          })
        },
        remove(name: string, options: CookieOptions) {
          request.cookies.set({
            name,
            value: '',
            ...options,
          })
          response = NextResponse.next({
            request: {
              headers: request.headers,
            },
          })
          response.cookies.set({
            name,
            value: '',
            ...options,
          })
        },
      },

    },
  )

  const { data, error: authError } = await supabase.auth.getUser()

  if (authError && authError.name !== "AuthSessionMissingError") {
    console.error("Error fetching user in middleware:", authError);

    return new NextResponse("Internal Server Error", { status: 500 });
  }

  const user = data.user;

  if (!user) {
    const { pathname } = request.nextUrl

    // Public routes that do not require authentication
    const publicRoutes = ["/auth/login", "/"]
    const isPublicRoute =
      publicRoutes.includes(pathname) ||
      pathname.startsWith("/survey") || // Allow public access to take surveys
      pathname.startsWith("/api/surveys") // Allow public access to submit surveys

    if (!isPublicRoute) {
      const url = request.nextUrl.clone()
      url.pathname = "/auth/login"
      return NextResponse.redirect(url)
    }

    return response
  }

  const { data: profile, error: profileError } = await supabase.from("profiles").select("role").eq("id", user.id).single()

  if (profileError && profileError.code !== 'PGRST116') {
    console.error("Error fetching user profile in middleware:", profileError)
    return new NextResponse("Internal Server Error", { status: 500 });
  }

  const userRole = profile?.role
  const url = request.nextUrl.clone()

  const handleRoleBasedRedirect = () => {
    const { pathname } = request.nextUrl
    // Public routes for authenticated users without a role
    // Self-registration is disabled, so /auth/register is not included here
    const publicRoutes = ["/auth/login", "/"]

    if (pathname === "/") {
      // If user has no role, let them stay on the public homepage.
      // This prevents a redirect loop for users who are authenticated but have no profile.
      if (!userRole) {
        return null // Do not redirect
      }

      switch (userRole) {
        case "admin":
          return NextResponse.redirect(new URL("/admin", request.url))
        case "agent":
          return NextResponse.redirect(new URL("/agent", request.url))
        case "client":
          return NextResponse.redirect(new URL("/client", request.url))
        default:
          // This case should ideally not be hit if the above check is in place.
          // But as a fallback, we can avoid the redirect loop by not redirecting.
          return null
      }
    }
  }

  const redirect = handleRoleBasedRedirect()
  if (redirect) {
    return redirect
  }

  await supabase.auth.getUser()

  return response
}