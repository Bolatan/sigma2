"use server"

import { createSupabaseServerClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"
import { z } from "zod"

const UserCreateSchema = z.object({
  fullName: z.string().min(1, "Full name is required."),
  username: z.string().min(1, "Username is required."),
  email: z.string().email("Invalid email address."),
  password: z.string().min(6, "Password must be at least 6 characters."),
  role: z.enum(["admin", "agent", "client"]),
})

export async function createUser(formData: FormData) {
  const supabase = createSupabaseServerClient()

  const {
    data: { user: adminUser },
  } = await supabase.auth.getUser()
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", adminUser!.id).single()

  if (profile?.role !== "admin") {
    return { success: false, message: "You are not authorized to perform this action." }
  }

  const rawData = Object.fromEntries(formData.entries())
  const validated = UserCreateSchema.safeParse(rawData)

  if (!validated.success) {
    return { success: false, message: "Invalid data provided.", errors: validated.error.flatten().fieldErrors }
  }

  const { email, password, fullName, username, role } = validated.data

  const { data: newUser, error } = await supabase.auth.admin.createUser({
    email,
    password,
    email_confirm: true, // Auto-confirm user since they are created by an admin
    user_metadata: {
      full_name: fullName,
      username,
      role,
    },
  })

  if (error) {
    return { success: false, message: `Failed to create user: ${error.message}` }
  }

  if (!newUser || !newUser.user) {
    return { success: false, message: "Failed to create user." }
  }

  // Manually insert into profiles table
  const { error: profileError } = await supabase.from("profiles").insert({
    id: newUser.user.id,
    username,
    email,
    full_name: fullName,
    role,
  })

  if (profileError) {
    // If profile insertion fails, we should probably delete the user we just created
    await supabase.auth.admin.deleteUser(newUser.user.id)
    return { success: false, message: `Failed to create profile: ${profileError.message}` }
  }

  revalidatePath("/admin")
  return { success: true, message: "User created successfully." }
}

export async function getUsers() {
  const supabase = createSupabaseServerClient()

  const {
    data: { users },
    error,
  } = await supabase.auth.admin.listUsers()

  if (error) {
    console.error("Error fetching users:", error)
    return []
  }

  const userIds = users.map((user) => user.id)
  const { data: profiles, error: profilesError } = await supabase.from("profiles").select("*").in("id", userIds)

  if (profilesError) {
    console.error("Error fetching profiles:", profilesError)
    return []
  }

  const usersWithProfiles = users.map((user) => {
    const profile = profiles.find((p) => p.id === user.id)
    return {
      ...user,
      profile,
    }
  })

  return usersWithProfiles
}
