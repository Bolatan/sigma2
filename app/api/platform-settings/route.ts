import { createSupabaseServerClient } from "@/lib/supabase/server"
import { type NextRequest, NextResponse } from "next/server"

export async function GET() {
  try {
    const supabase = createSupabaseServerClient()
    const { data, error } = await supabase
      .from("platform_settings")
      .select("settings")
      .eq("id", 1)
      .single()

    if (error) {
      console.error("Error fetching platform settings:", error)
      return NextResponse.json({ error: "Failed to fetch settings" }, { status: 500 })
    }

    return NextResponse.json(data.settings)
  } catch (error) {
    console.error("Error in GET /api/platform-settings:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const supabase = createSupabaseServerClient()
    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const { data: profile } = await supabase.from("profiles").select("role").eq("id", userData.user.id).single();

    if (!profile || profile.role !== "admin") {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const settings = await request.json()

    const { error } = await supabase
      .from("platform_settings")
      .update({ settings })
      .eq("id", 1)

    if (error) {
      console.error("Error updating platform settings:", error)
      return NextResponse.json({ error: "Failed to update settings" }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error in POST /api/platform-settings:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
