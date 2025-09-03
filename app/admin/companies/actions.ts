"use server"

import { createSupabaseServerClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"
import { z } from "zod"
import { logAdminAction } from "@/lib/audit"

const CompanySchema = z.object({
  name: z.string().min(1, "Company name is required."),
})

export async function createCompany(formData: FormData) {
  const supabase = createSupabaseServerClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { success: false, message: "Not authenticated." }

  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).single()
  if (profile?.role !== "admin") return { success: false, message: "Not authorized." }

  const validated = CompanySchema.safeParse({ name: formData.get("name") })
  if (!validated.success) {
    return { success: false, message: "Invalid data." }
  }

  const { data, error } = await supabase.from("companies").insert({
    name: validated.data.name,
    created_by: user.id
  }).select().single()

  if (error) {
    return { success: false, message: `Failed to create company: ${error.message}` }
  }

  await logAdminAction(supabase, user.id, "create_company", { companyId: data.id, companyName: data.name })
  revalidatePath("/admin")
  return { success: true, message: "Company created successfully." }
}

export async function updateCompany(formData: FormData) {
  const supabase = createSupabaseServerClient()
  const companyId = formData.get("companyId") as string

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { success: false, message: "Not authenticated." }

  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).single()
  if (profile?.role !== "admin") return { success: false, message: "Not authorized." }

  const validated = CompanySchema.safeParse({ name: formData.get("name") })
  if (!validated.success) {
    return { success: false, message: "Invalid data." }
  }

  const { error } = await supabase
    .from("companies")
    .update({ name: validated.data.name })
    .eq("id", companyId)

  if (error) {
    return { success: false, message: `Failed to update company: ${error.message}` }
  }

  await logAdminAction(supabase, user.id, "update_company", { companyId, newName: validated.data.name })
  revalidatePath("/admin")
  return { success: true, message: "Company updated successfully." }
}

export async function deleteCompany(companyId: string) {
  const supabase = createSupabaseServerClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { success: false, message: "Not authenticated." }

  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).single()
  if (profile?.role !== "admin") return { success: false, message: "Not authorized." }

  if (!companyId) return { success: false, message: "Company ID is required." }

  const { error } = await supabase.from("companies").delete().eq("id", companyId)

  if (error) {
    return { success: false, message: `Failed to delete company: ${error.message}` }
  }

  await logAdminAction(supabase, user.id, "delete_company", { companyId })
  revalidatePath("/admin")
  return { success: true, message: "Company deleted successfully." }
}
