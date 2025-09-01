"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Plus, BarChart3, Users, FileText, LogOut } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { SurveyList } from "@/components/survey-list"
import { ClientManagement } from "./client-management"
import { User } from "@supabase/supabase-js"

interface DashboardStats {
  mySurveys: number
  activeClients: number
  totalResponses: number
}

export function AgentDashboard() {
  const [stats, setStats] = useState<DashboardStats>({
    mySurveys: 0,
    activeClients: 0,
    totalResponses: 0,
  })
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const router = useRouter()
  const supabase = createClient()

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
        .select("id, client_id")
        .eq("agent_id", agentId)

      if (surveysError) throw surveysError

      const surveyIds = surveys.map((s) => s.id)
      const { data: responses, error: responsesError } = await supabase
        .from("survey_responses")
        .select("id")
        .in("survey_id", surveyIds)

      if (responsesError) throw responsesError

      const activeClients = new Set(surveys.map((s) => s.client_id).filter(Boolean)).size

      setStats({
        mySurveys: surveys.length,
        activeClients,
        totalResponses: responses.length,
      })
    } catch (error) {
      console.error("Error fetching dashboard stats:", error)
    } finally {
      setLoading(false)
    }
  }

  const handleSignOut = async () => {
    await supabase.auth.signOut()
    router.push("/auth/login")
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="border-b bg-card">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-foreground">Agent Dashboard</h1>
              <p className="text-muted-foreground">Manage surveys for your clients</p>
            </div>
            <div className="flex gap-2">
              <Button asChild>
                <Link href="/surveys/create">
                  <Plus className="w-4 h-4 mr-2" />
                  Create Survey
                </Link>
              </Button>
              <Button onClick={handleSignOut} variant="destructive">
                <LogOut className="w-4 h-4 mr-2" />
                Sign Out
              </Button>
            </div>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Assigned Surveys</CardTitle>
              <FileText className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{loading ? "..." : stats.mySurveys}</div>
              <p className="text-xs text-muted-foreground">+2 this week</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Active Clients</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{loading ? "..." : stats.activeClients}</div>
              <p className="text-xs text-muted-foreground">+1 this month</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Responses</CardTitle>
              <BarChart3 className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{loading ? "..." : stats.totalResponses.toLocaleString()}</div>
              <p className="text-xs text-muted-foreground">+15% this month</p>
            </CardContent>
          </Card>
        </div>

        <Tabs defaultValue="surveys" className="space-y-6">
          <TabsList>
            <TabsTrigger value="surveys">My Assigned Surveys</TabsTrigger>
            <TabsTrigger value="clients">Clients</TabsTrigger>
          </TabsList>

          <TabsContent value="surveys">
            <SurveyList agentId={user?.id} />
          </TabsContent>

          <TabsContent value="clients">
            <ClientManagement />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  )
}
