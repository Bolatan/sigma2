import { createServerClient } from "@supabase/ssr"
import { NextResponse, type NextRequest } from "next/server"

export async function updateSession(request: NextRequest) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (!supabaseUrl || !supabaseAnonKey) {
    console.error("Missing Supabase environment variables")
    return new NextResponse(
      "Internal Server Error: Missing Supabase environment variables. Please check server configuration.",
      { status: 500 },
    )
  }

  let supabaseResponse = NextResponse.next({
    request,
  })

  const supabase = createServerClient(
    supabaseUrl,
    supabaseAnonKey,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => {
            supabaseResponse.cookies.set(name, value, options)
          })
        },
      },
    },
  )

  const {
    data: { user },
  } = await supabase.auth.getUser()

  const publicRoutes = ["/auth/login", "/auth/register", "/"]
  const isPublicRoute = publicRoutes.includes(request.nextUrl.pathname)

  if (user) {
    const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).single()
    const userRole = profile?.role
    const url = request.nextUrl.clone()
    const { pathname } = request.nextUrl

    if (userRole?.toLowerCase() === "admin" && !request.nextUrl.pathname.startsWith("/admin")) {
      url.pathname = "/admin"
      return NextResponse.redirect(url)
    } else if (
      userRole?.toLowerCase() === "agent" &&
      !request.nextUrl.pathname.startsWith("/agent") &&
      !request.nextUrl.pathname.startsWith("/survey")
    ) {
      url.pathname = "/agent"
      return NextResponse.redirect(url)
    } else if (userRole?.toLowerCase() === "client" && !request.nextUrl.pathname.startsWith("/client")) {
      url.pathname = "/client"
      return NextResponse.redirect(url)
    }
  } else if (!isPublicRoute) {
    const url = request.nextUrl.clone()
    url.pathname = "/auth/login"
    return NextResponse.redirect(url)
  }

  return supabaseResponse
}
