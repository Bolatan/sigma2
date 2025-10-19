"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { UserProfile } from "@/components/user-profile";
import { BarChart3, FileText, LogOut, Plus } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { logout } from "@/app/auth/actions"
import { useUserRole } from "@/hooks/use-user-role"

import { SurveyList } from "@/components/survey-list"

interface DashboardStats {
  assignedSurveys: number
  totalResponses: number
}

// Define the User type based on what's available from Supabase auth
interface User {
  id: string
  email?: string
  // Add other relevant user properties if needed
}


export function AgentDashboard() {
  const [stats, setStats] = useState<DashboardStats>({
    assignedSurveys: 0,
    totalResponses: 0,
  })
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const router = useRouter()
  const supabase = createClient()
  const { role, loading: roleLoading } = useUserRole()


  useEffect(() => {
    const init = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      setUser(user)
      if (user) {
        fetchDashboardStats(user.id)
      } else {
        setLoading(false)
      }
    }
    init()
  }, [])

  const fetchDashboardStats = async (agentId: string) => {
    try {
      setLoading(true)
      const { data: surveys, error: surveysError } = await supabase
        .from("surveys")
        .select("id")
        .eq("agent_id", agentId)

      if (surveysError) throw surveysError

      const surveyIds = surveys.map((s) => s.id)
      const { data: responses, error: responsesError } = await supabase
        .from("survey_responses")
        .select("id")
        .in("survey_id", surveyIds)

      if (responsesError) throw responsesError

      setStats({
        assignedSurveys: surveys.length,
        totalResponses: responses.length,
      })
    } catch (error) {
      console.error("Error fetching dashboard stats:", error)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="border-b bg-card">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-foreground">Agent Dashboard</h1>

              <p className="text-muted-foreground">Welcome. Here are the surveys you are assigned to.</p>
            </div>
            <div className="flex gap-2">
              <Button asChild variant="outline">
                <Link href="/analytics">
                  <BarChart3 className="w-4 h-4 mr-2" />
                  Analytics
                </Link>
              </Button>
              <Button asChild>
                <Link href="/surveys/create">
                  <Plus className="w-4 h-4 mr-2" />
                  Create Survey
                </Link>
              </Button>
              <UserProfile />
              <Button
                onClick={async () => {
                  await logout()
                }}
                variant="destructive"
              >
                <LogOut className="w-4 h-4 mr-2" />
                Sign Out
              </Button>
            </div>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-8">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Assigned Surveys</CardTitle>
              <FileText className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{loading ? "..." : stats.assignedSurveys}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Responses</CardTitle>
              <BarChart3 className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{loading ? "..." : stats.totalResponses.toLocaleString()}</div>
            </CardContent>
          </Card>
        </div>

        <Tabs defaultValue="surveys" className="space-y-6">
          <TabsList>
            <TabsTrigger value="surveys">My Assigned Surveys</TabsTrigger>
          </TabsList>

          <TabsContent value="surveys">
            <SurveyList agentId={user?.id} role={role} />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  )
}
