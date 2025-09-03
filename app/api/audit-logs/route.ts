import { createSupabaseServerClient } from "@/lib/supabase/server"
import { NextResponse } from "next/server"

export async function GET() {
  const supabase = createSupabaseServerClient()

  // This query is an adaptation of the one from the Supabase pgaudit documentation.
  // It fetches the last 100 audit log entries.
  const { data, error } = await supabase.rpc("get_audit_logs")

  if (error) {
    console.error("Error fetching audit logs:", error)
    return NextResponse.json({ error: "Failed to fetch audit logs" }, { status: 500 })
  }

  return NextResponse.json(data)
}
