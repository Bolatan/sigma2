"use server"

import {
  createClient,
  createServiceRoleClient,
} from "@/lib/supabase/server"
import { z } from "zod"
import { logUserAction } from "@/lib/server/audit-log"

export async function getCompanies() {
  const supabase = await createClient()
  const { data, error } = await supabase.from("companies").select("id, name")

  if (error) {
    console.error("Error fetching companies:", error)
    return []
  }

  return data
}

const CompanySchema = z.object({
  name: z.string().min(1, "Company name is required"),
})

export async function createCompany(formData: FormData) {
  const validatedFields = CompanySchema.safeParse({
    name: formData.get("name"),
  })

  if (!validatedFields.success) {
    return { success: false, message: "Invalid company name." }
  }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    return { success: false, message: "Not authenticated." }
  }

  const supabaseAdmin = createServiceRoleClient()
  const { error } = await supabaseAdmin
    .from("companies")
    .insert({ name: validatedFields.data.name, created_by: user.id })

  if (error) {
    return { success: false, message: error.message }
  }

  await logUserAction("create_company", {
    company_name: validatedFields.data.name,
  });

  return { success: true, message: "Company created successfully." }
}

const UpdateCompanySchema = z.object({
  companyId: z.string(),
  name: z.string().min(1, "Company name is required"),
})

export async function updateCompany(formData: FormData) {
  const validatedFields = UpdateCompanySchema.safeParse({
    companyId: formData.get("companyId"),
    name: formData.get("name"),
  })

  if (!validatedFields.success) {
    return { success: false, message: "Invalid data." }
  }

  const supabaseAdmin = createServiceRoleClient()
  const { error } = await supabaseAdmin
    .from("companies")
    .update({ name: validatedFields.data.name })
    .eq("id", validatedFields.data.companyId)

  if (error) {
    return { success: false, message: error.message }
  }

  await logUserAction("update_company", {
    company_id: validatedFields.data.companyId,
    new_name: validatedFields.data.name,
  });

  return { success: true, message: "Company updated successfully." }
}

export async function deleteCompany(companyId: string) {
  if (!companyId) {
    return { success: false, message: "Company ID is required." }
  }

  const supabaseAdmin = createServiceRoleClient()
  const { error } = await supabaseAdmin
    .from("companies")
    .delete()
    .eq("id", companyId)

  if (error) {
    return { success: false, message: error.message }
  }

  await logUserAction("delete_company", { company_id: companyId });

  return { success: true, message: "Company deleted successfully." }
}