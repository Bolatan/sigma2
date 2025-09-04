"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { MoreHorizontal, Plus } from "lucide-react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { ProjectFormDialog } from "./project-form-dialog"
import { DeleteProjectDialog } from "./delete-project-dialog"
import { createClient } from "@/lib/supabase/client"

type Project = {
  id: string;
  name: string;
  description: string | null;
  created_at: string;
};

export function ProjectManagement() {
  const router = useRouter()
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [editingProject, setEditingProject] = useState<Project | null>(null)
  const [deletingProject, setDeletingProject] = useState<Project | null>(null)
  const [projects, setProjects] = useState<Project[]>([])
  const supabase = createClient()

  const refreshProjects = async () => {
    const { data, error } = await supabase
      .from("projects")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Error fetching projects:", error);
    } else {
      setProjects(data || []);
    }
  }

  useEffect(() => {
    refreshProjects()
  }, [])

  const handleAddClick = () => {
    setEditingProject(null)
    setIsFormOpen(true)
  }

  const handleEditClick = (project: Project) => {
    setEditingProject(project)
    setIsFormOpen(true)
  }

  const handleDeleteClick = (project: Project) => {
    setDeletingProject(project)
  }

  return (
    <>
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Projects</CardTitle>
              <CardDescription>Create and manage your survey projects.</CardDescription>
            </div>
            <Button onClick={handleAddClick}>
              <Plus className="w-4 h-4 mr-2" />
              Create Project
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Description</TableHead>
                <TableHead>Created At</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {projects.map((project) => (
                <TableRow key={project.id}>
                  <TableCell>{project.name}</TableCell>
                  <TableCell>{project.description}</TableCell>
                  <TableCell>{new Date(project.created_at).toLocaleDateString()}</TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" className="h-8 w-8 p-0">
                          <span className="sr-only">Open menu</span>
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => handleEditClick(project)}>Edit</DropdownMenuItem>
                        <DropdownMenuItem
                          className="text-destructive"
                          onClick={() => handleDeleteClick(project)}
                        >
                          Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <ProjectFormDialog
        isOpen={isFormOpen}
        onOpenChange={setIsFormOpen}
        onProjectAdded={refreshProjects}
        project={editingProject}
      />

      {deletingProject && (
        <DeleteProjectDialog
          isOpen={!!deletingProject}
          onOpenChange={(isOpen) => !isOpen && setDeletingProject(null)}
          projectId={deletingProject.id}
          projectName={deletingProject.name}
          onProjectDeleted={refreshProjects}
        />
      )}
    </>
  )
}
