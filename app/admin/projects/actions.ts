"use server"

import { createClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"
import { z } from "zod"
import { logUserAction } from "@/lib/server/audit-log"

const ProjectSchema = z.object({
  name: z.string().min(1, "Project name is required."),
  description: z.string().optional(),
})

const ProjectUpdateSchema = z.object({
    id: z.string().uuid(),
    name: z.string().min(1, "Project name is required."),
    description: z.string().optional(),
});

async function checkAdmin() {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) throw new Error("Not authenticated")
    const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).single()
    if (profile?.role !== "admin") throw new Error("Not authorized")
}

export async function createProject(prevState: any, formData: FormData) {
    try {
        await checkAdmin();
        const supabase = await createClient();
        const rawData = Object.fromEntries(formData.entries());
        const validated = ProjectSchema.safeParse(rawData);

        if (!validated.success) {
            return { success: false, message: "Invalid data provided.", errors: validated.error.flatten().fieldErrors }
        }

        const { name, description } = validated.data;
        const { error } = await supabase.from("projects").insert([{ name, description }]);

        if (error) {
            return { success: false, message: `Failed to create project: ${error.message}` }
        }

        revalidatePath("/admin/projects");
        await logUserAction("create_project", {
          project_name: name,
        });
        return { success: true, message: "Project created successfully." }
    } catch (error: any) {
        return { success: false, message: error.message }
    }
}

export async function updateProject(prevState: any, formData: FormData) {
    try {
        await checkAdmin();
        const supabase = await createClient();
        const rawData = Object.fromEntries(formData.entries());
        const validated = ProjectUpdateSchema.safeParse(rawData);

        if (!validated.success) {
            return { success: false, message: "Invalid data provided.", errors: validated.error.flatten().fieldErrors }
        }

        const { id, name, description } = validated.data;
        const { error } = await supabase.from("projects").update({ name, description }).eq("id", id);

        if (error) {
            return { success: false, message: `Failed to update project: ${error.message}` }
        }

        revalidatePath("/admin/projects");
        await logUserAction("update_project", {
          project_id: id,
          new_name: name,
        });
        return { success: true, message: "Project updated successfully." }
    } catch (error: any) {
        return { success: false, message: error.message }
    }
}

export async function deleteProject(projectId: string) {
    try {
        await checkAdmin();
        const supabase = await createClient();

        if (!projectId) {
            return { success: false, message: "Project ID is required." }
        }

        const { error } = await supabase.from("projects").delete().eq("id", projectId);

        if (error) {
            return { success: false, message: `Failed to delete project: ${error.message}` }
        }

        revalidatePath("/admin/projects");
        await logUserAction("delete_project", { project_id: projectId });
        return { success: true, message: "Project deleted successfully." }
    } catch (error: any) {
        return { success: false, message: error.message }
    }
}