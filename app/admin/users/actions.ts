"use server"

import { createClient, createServiceRoleClient } from "@/lib/supabase/server"
import { z } from "zod"
import { logUserAction } from "@/lib/server/audit-log"
import { revalidatePath } from "next/cache"

const UserSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8, "Password must be at least 8 characters long"),
  fullName: z.string().min(1, "Full name is required"),
  role: z.enum(["admin", "agent", "client"]),
  companyId: z.preprocess(
    (val) => (val === null || val === "" ? undefined : val),
    z.string().optional()
  ),
})

export async function createUser(formData: FormData) {
  const validatedFields = UserSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    fullName: formData.get("fullName"),
    role: formData.get("role"),
    companyId: formData.get("companyId"),
  })

  if (!validatedFields.success) {
    return {
      error: validatedFields.error.flatten().fieldErrors,
    }
  }

  const supabase = await createClient()

  const { data: authData, error: adminError } = await supabase.auth.getUser()

  if (adminError || !authData?.user) {
    return { error: "Not authenticated or failed to get admin user." }
  }

  const { user: adminUser } = authData

  const { data: adminProfile, error: adminProfileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", adminUser.id)
    .single()

  if (adminProfileError || adminProfile?.role !== "admin") {
    return { error: "You do not have permission to create users." }
  }

  const { email, password, fullName, role, companyId } = validatedFields.data
  const supabaseAdmin = createServiceRoleClient()

  const userMetadata: { [key: string]: any } = {
    full_name: fullName,
    role: role,
  }

  if (role === "client" && companyId) {
    userMetadata.company_id = companyId
  }

  const { data, error } = await supabaseAdmin.auth.admin.createUser({
    email,
    password,
    email_confirm: true, // Auto-confirm user since they are created by an admin
    user_metadata: userMetadata,
  })

  if (error) {
    return {
      error: error.message,
    }
  }

  await logUserAction("create_user", {
    created_user_id: data.user.id,
    email: data.user.email,
    role,
  })
  revalidatePath("/admin")

  return {
    data,
  }
}

export async function getUsers() {
  const supabase = await createClient()

  const { data: authData, error: adminError } = await supabase.auth.getUser()

  if (adminError || !authData?.user) {
    return { error: "Not authenticated or failed to get admin user." }
  }
  const adminUser = authData.user

  const { data: adminProfile, error: adminProfileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", adminUser.id)
    .single()

  if (adminProfileError || adminProfile?.role !== "admin") {
    return { error: "You do not have permission to view users." }
  }

  const supabaseAdmin = createServiceRoleClient()
  const { data, error } = await supabaseAdmin.auth.admin.listUsers()

  if (error) {
    return {
      error: error.message,
    }
  }

  // Safely handle the response to prevent a TypeError if data is null.
  if (!data) {
    return { error: "An unexpected error occurred while fetching users." }
  }

  return {
    data: data.users,
  }
}

const DeleteUserSchema = z.object({
  userId: z.string(),
})

export async function deleteUser(formData: FormData) {
  const validatedFields = DeleteUserSchema.safeParse({
    userId: formData.get("userId"),
  })

  if (!validatedFields.success) {
    return {
      error: "Invalid user ID.",
    }
  }

  const supabase = await createClient()

  const {
    data: { user: adminUser },
    error: adminError,
  } = await supabase.auth.getUser()

  if (adminError || !adminUser) {
    return { error: "Not authenticated or failed to get admin user." }
  }

  const { data: adminProfile, error: adminProfileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", adminUser.id)
    .single()

  if (adminProfileError || adminProfile?.role !== "admin") {
    return { error: "You do not have permission to delete users." }
  }

  const { userId } = validatedFields.data

  if (userId === adminUser.id) {
    return { error: "You cannot delete your own account." }
  }

  const supabaseAdmin = createServiceRoleClient()
  if (!supabaseAdmin) {
    return { error: "Failed to create Supabase admin client." }
  }

  // Fetch the user's email before deleting them, for audit logging purposes.
  const { data: userToDelete, error: getUserError } =
    await supabaseAdmin.auth.admin.getUserById(userId)

  if (getUserError) {
    // Log the action with the user ID if the user can't be fetched.
    await logUserAction(
      "delete_user_attempt",
      {
        deleted_user_id: userId,
        error: "Failed to fetch user details before deletion.",
      },
      { userId: adminUser.id, userEmail: adminUser.email }
    )
    return { error: "Failed to fetch user details before deletion." }
  }

  const userEmail = userToDelete.user.email
  const { data, error } = await supabaseAdmin.auth.admin.deleteUser(userId)

  if (error) {
    return {
      error: error.message,
    }
  }

  await logUserAction(
    "delete_user",
    { deleted_user_id: userId, deleted_user_email: userEmail },
    { userId: adminUser.id, userEmail: adminUser.email }
  )
  revalidatePath("/admin")

  return {
    data,
  }
}

const UpdateUserSchema = z.object({
  userId: z.string(),
  email: z.string().email(),
  password: z
    .preprocess(
      (val) => (val === null || val === "" ? undefined : val),
      z
        .string()
        .min(8, "Password must be at least 8 characters long")
        .optional()
    ),
  fullName: z.string().min(1, "Full name is required"),
  role: z.enum(["admin", "agent", "client"]),
  companyId: z.preprocess(
    (val) => (val === null || val === "" ? undefined : val),
    z.string().optional()
  ),
})

export async function updateUser(formData: FormData) {
  const validatedFields = UpdateUserSchema.safeParse({
    userId: formData.get("userId"),
    email: formData.get("email"),
    password: formData.get("password"),
    fullName: formData.get("fullName"),
    role: formData.get("role"),
    companyId: formData.get("companyId"),
  })

  if (!validatedFields.success) {
    return {
      error: validatedFields.error.flatten().fieldErrors,
    }
  }

  const supabase = await createClient()

  const {
    data: { user: adminUser },
    error: adminError,
  } = await supabase.auth.getUser()

  if (adminError || !adminUser) {
    return { error: "Not authenticated or failed to get admin user." }
  }

  const { data: adminProfile, error: adminProfileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", adminUser.id)
    .single()

  if (adminProfileError || adminProfile?.role !== "admin") {
    return { error: "You do not have permission to update users." }
  }

  const { userId, email, password, fullName, role, companyId } =
    validatedFields.data

  const userUpdateData: any = {
    email,
    user_metadata: {
      full_name: fullName,
      role: role,
      company_id: role === "client" ? companyId || null : null,
    },
  }

  if (password) {
    userUpdateData.password = password
  }

  const supabaseAdmin = createServiceRoleClient()
  const { data, error } = await supabaseAdmin.auth.admin.updateUserById(
    userId,
    userUpdateData
  )

  if (error) {
    return {
      error: error.message,
    }
  }

  const { error: profileError } = await supabaseAdmin
    .from("profiles")
    .update({
      full_name: fullName,
      role: role,
      company_id: role === "client" ? companyId || null : null,
    })
    .eq("id", userId)

  if (profileError) {
    return {
      error: profileError.message,
    }
  }

  await logUserAction("update_user", {
    updated_user_id: userId,
    email,
    full_name: fullName,
    role,
  })
  revalidatePath("/admin")

  return {
    data,
  }
}