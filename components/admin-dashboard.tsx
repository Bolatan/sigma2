"use client"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Plus, BarChart3, Users, Settings, TrendingUp, LogOut, Building } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { logout } from "@/app/auth/actions"
import { SurveyList } from "@/components/survey-list"
import { SystemMonitoring } from "@/components/system-monitoring"
import { PlatformSettings } from "@/components/platform-settings"
import { AuditLogs } from "@/components/audit-logs"
import { CompanyManagement } from "./company-management"
import { UserProfile } from "./user-profile"
import { ProjectManagement } from "./project-management"
import { TeamManagement } from "./team-management"
import { UserManagement } from "./user-management"


interface DashboardStats {
  total_surveys: number
  active_users: number
  total_responses: number
  completion_rate: number
}

interface AdminDashboardProps {
  initialStats: DashboardStats | null
  teams: any[]
}

export function AdminDashboard({ initialStats, teams }: AdminDashboardProps) {
  const router = useRouter()

  return (
    <div className="min-h-screen bg-background">
        <div className="border-b bg-card">
          <div className="container mx-auto px-4 py-4">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-2xl font-bold text-foreground">Admin Dashboard</h1>
                <p className="text-muted-foreground">Manage surveys, users, and platform settings</p>
              </div>
              <div className="flex gap-2">
                <Button asChild variant="outline">
                  <Link href="/admin/analytics">
                    <TrendingUp className="w-4 h-4 mr-2" />
                    Advanced Analytics
                  </Link>
                </Button>
                <Button onClick={() => router.push("/surveys/create")}>
                  <Plus className="w-4 h-4 mr-2" />
                  Create Survey
                </Button>
                <UserProfile />
                <form action={logout}>
                  <Button type="submit" variant="destructive">
                    <LogOut className="w-4 h-4 mr-2" />
                    Sign Out
                  </Button>
                </form>
              </div>
            </div>
          </div>
        </div>

        <div className="container mx-auto px-4 py-8">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Surveys</CardTitle>
                <BarChart3 className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{initialStats?.total_surveys ?? 0}</div>
              </CardContent>
            </Card>


            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Active Users</CardTitle>
                <Users className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{initialStats?.active_users ?? 0}</div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Responses</CardTitle>
                <BarChart3 className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{initialStats?.total_responses ?? 0}</div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Completion Rate</CardTitle>
                <Settings className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {(initialStats?.completion_rate ?? 0).toFixed(1)}%
                </div>
              </CardContent>
            </Card>
            <Link href="/admin/companies" className="block">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Company Management</CardTitle>
                  <Building className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                    <p className="text-xs text-muted-foreground">
                      Manage client companies and surveys.
                    </p>
                </CardContent>
              </Card>
            </Link>
          </div>

          <Tabs defaultValue="surveys" className="space-y-6">
            <TabsList>
              <TabsTrigger value="surveys">Surveys</TabsTrigger>
              <TabsTrigger value="projects">Projects</TabsTrigger>
              <TabsTrigger value="companies">Companies</TabsTrigger>
              <TabsTrigger value="teams">Teams</TabsTrigger>
              <TabsTrigger value="users">Users</TabsTrigger>
              <TabsTrigger value="settings">Settings</TabsTrigger>
              <TabsTrigger value="monitoring">System</TabsTrigger>
              <TabsTrigger value="audit">Audit Logs</TabsTrigger>
            </TabsList>


            <TabsContent value="surveys">
              <SurveyList isAdmin={true} />
            </TabsContent>

            <TabsContent value="projects">
              <ProjectManagement />
            </TabsContent>

            <TabsContent value="companies">
              <CompanyManagement />
            </TabsContent>

            

            <TabsContent value="teams">
              <TeamManagement initialTeams={teams} />
            </TabsContent>

            <TabsContent value="users">
              <UserManagement />
            </TabsContent>

            <TabsContent value="settings">
              <PlatformSettings />
            </TabsContent>

            <TabsContent value="monitoring">
              <SystemMonitoring />
            </TabsContent>

            <TabsContent value="audit">
              <AuditLogs />
            </TabsContent>
          </Tabs>
        </div>

      </div>
  )
}
