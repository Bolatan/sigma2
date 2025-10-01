"use server"

import { createSupabaseServerClient, createSupabaseServiceRoleClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"
import { z } from "zod"
import { logAdminAction } from "@/lib/audit"

const ClientUpdateSchema = z.object({
  userId: z.string().uuid(),
  fullName: z.string().min(1, "Full name is required."),
  companyId: z.string().uuid("A valid company must be selected."),
  password: z.string().min(6, "Password must be at least 6 characters.").optional().or(z.literal('')),
})

const ClientCreateSchema = z.object({
    fullName: z.string().min(1, "Full name is required."),
    username: z.string().min(3, "Username must be at least 3 characters."),
    email: z.string().email("Invalid email address."),
    password: z.string().min(6, "Password must be at least 6 characters."),
    companyId: z.string().uuid("A valid company must be selected."),
})

export async function createClient(formData: FormData) {
    const supabase = createSupabaseServerClient()

    const { data: { user: adminUser } } = await supabase.auth.getUser()
    if (!adminUser) {
        return { success: false, message: "Not authenticated." }
    }

    const { data: profile } = await supabase.from("profiles").select("role").eq("id", adminUser.id).single()

    if (profile?.role !== "admin") {
      return { success: false, message: "You are not authorized to perform this action." }
    }

    const rawData = Object.fromEntries(formData.entries())
    const validated = ClientCreateSchema.safeParse(rawData)

    if (!validated.success) {
      return { success: false, message: "Invalid data provided.", errors: validated.error.flatten().fieldErrors }
    }

    const { email, password, fullName, companyId, username } = validated.data

    const supabaseAdmin = createSupabaseServiceRoleClient()
    const { data: newUser, error } = await supabaseAdmin.auth.admin.createUser({
        email,
        password,
        email_confirm: false,
        user_metadata: {
            full_name: fullName,
            username: username,
            role: "client",
            company_id: companyId,
        }
    })

    if (error) {
        return { success: false, message: `Failed to create client: ${error.message}` }
    }

    if (!newUser?.user) {
        return { success: false, message: "Failed to create client, user object not returned." }
    }

    // Associate the new user with the company in the profiles table
    const { error: profileError } = await supabaseAdmin
        .from("profiles")
        .update({ company_id: companyId })
        .eq("id", newUser.user.id)

    if (profileError) {
        // If profile update fails, roll back user creation
        await supabaseAdmin.auth.admin.deleteUser(newUser.user.id)
        return { success: false, message: `Failed to update client profile: ${profileError.message}` }
    }

    await logAdminAction(adminUser.id, "create_client", { newUserId: newUser.user.id, email: newUser.user.email, companyId })

    revalidatePath("/admin")
    return { success: true, message: "Client created successfully." }
}

export async function updateClient(formData: FormData) {
  const supabase = createSupabaseServerClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return { success: false, message: "Not authenticated." }
  }

  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).single()

  if (profile?.role !== "admin") {
    return { success: false, message: "You are not authorized to perform this action." }
  }

  const rawData = Object.fromEntries(formData.entries())
  const validated = ClientUpdateSchema.safeParse(rawData)

  if (!validated.success) {
    return { success: false, message: "Invalid data provided.", errors: validated.error.flatten().fieldErrors }
  }

  const { userId, fullName, companyId, password } = validated.data

  const supabaseAdmin = createSupabaseServiceRoleClient()

  const { data: { user: clientUser }, error: getUserError } = await supabaseAdmin.auth.admin.getUserById(userId)

  if (getUserError) {
    return { success: false, message: `Failed to retrieve user: ${getUserError.message}` }
  }

  const { error: authError } = await supabaseAdmin.auth.admin.updateUserById(
    userId,
    {
      password: (password && password.length > 0) ? password : undefined,
      user_metadata: { ...clientUser.user_metadata, full_name: fullName, company_id: companyId }
    }
  )

  if (authError) {
    return { success: false, message: `Failed to update user: ${authError.message}` }
  }

  const { error: profileError } = await supabase
    .from("profiles")
    .update({ company_id: companyId })
    .eq("id", userId)

  if (profileError) {
    return { success: false, message: `Failed to update profile: ${profileError.message}` }
  }

  await logAdminAction(user.id, "update_client", { updatedUserId: userId, updatedFields: { fullName, companyId, password: !!password }})
  revalidatePath("/admin")
  return { success: true, message: "Client updated successfully." }
}

export async function deleteClient(userId: string) {
    const supabase = createSupabaseServerClient()

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return { success: false, message: "Not authenticated." }
    }

    const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).single()

    if (profile?.role !== "admin") {
      return { success: false, message: "You are not authorized to perform this action." }
    }

    if (!userId) {
      return { success: false, message: "User ID is required." }
    }

    const supabaseAdmin = createSupabaseServiceRoleClient()
    const { error } = await supabaseAdmin.auth.admin.deleteUser(userId)

    if (error) {
      return { success: false, message: `Failed to delete client: ${error.message}` }
    }

    await logAdminAction(user.id, "delete_client", { deletedUserId: userId })
    revalidatePath("/admin")
    return { success: true, message: "Client deleted successfully." }
}
