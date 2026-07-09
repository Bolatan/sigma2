import { CompanyManagement } from "@/components/company-management";
import { createClient } from "@/lib/supabase/server";
import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";

export default async function CompanyManagementPage() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) {
    redirect("/auth/login");
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <div className="mb-4">
        <Link href="/admin" className="flex items-center text-sm text-muted-foreground hover:text-foreground">
          <ChevronLeft className="w-4 h-4 mr-1" />
          Back to Dashboard
        </Link>
      </div>
      <CompanyManagement />
    </div>
  );
}