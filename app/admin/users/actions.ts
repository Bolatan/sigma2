"use server"

import { createClient } from "@/lib/supabase/server"
import { z } from "zod"

const UserSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8, "Password must be at least 8 characters long"),
  fullName: z.string().min(1, "Full name is required"),
  role: z.enum(["admin", "agent", "client"]),
})

export async function createUser(formData: FormData) {
  const validatedFields = UserSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    fullName: formData.get("fullName"),
    role: formData.get("role"),
  })

  if (!validatedFields.success) {
    return {
      error: validatedFields.error.flatten().fieldErrors,
    }
  }

  const supabase = createClient()

  const { data: { user: adminUser }, error: adminError } = await supabase.auth.getUser();

  if (adminError || !adminUser) {
    return { error: 'Not authenticated or failed to get admin user.' };
  }

  const { data: adminProfile, error: adminProfileError } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', adminUser.id)
    .single();

  if (adminProfileError || adminProfile?.role !== 'admin') {
    return { error: 'You do not have permission to create users.' };
  }

  const { email, password, fullName, role } = validatedFields.data

  const { data, error } = await supabase.auth.admin.createUser({
    email,
    password,
    email_confirm: true, // Auto-confirm user since they are created by an admin
    user_metadata: {
      full_name: fullName,
      role: role,
    },
  })

  if (error) {
    return {
      error: error.message,
    }
  }

  return {
    data,
  }
}
