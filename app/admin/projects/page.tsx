import ProjectManagement from "@/components/project-management";

export default function AdminProjectsPage() {
  return (
    <div className="container mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold mb-4">Project Management</h1>
      <ProjectManagement />
    </div>
  );
}
