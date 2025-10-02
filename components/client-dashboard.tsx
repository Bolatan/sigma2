"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Button } from "@/components/ui/button"
import { BarChart3, FileText, TrendingUp, Download, Calendar, LogOut } from "lucide-react"
import { ClientSurveyList } from "@/components/client-survey-list"
import { SurveyAnalytics } from "@/components/survey-analytics"
import { ReportsPanel } from "@/components/reports-panel"
import { UserProfile } from "@/components/user-profile"

interface DashboardStats {
  activeSurveys: number
  totalResponses: number
  avgCompletion: number
  recentActivity: number
}

export function ClientDashboard() {
  const [stats, setStats] = useState<DashboardStats>({
    activeSurveys: 0,
    totalResponses: 0,
    avgCompletion: 0,
    recentActivity: 0,
  })
  const [loading, setLoading] = useState(true)
  const router = useRouter()
  const supabase = createClient()

  useEffect(() => {
    fetchDashboardStats()
  }, [])

  const fetchDashboardStats = async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) throw new Error("User not found")

      const { data: surveys, error } = await supabase.rpc("get_surveys_for_client", { p_client_id: user.id })

      if (error) throw error

      if (surveys) {
        const activeSurveys = surveys.filter((s: any) => s.status === "active").length
        const totalResponses = surveys.reduce((sum: number, survey: any) => sum + (survey.responses_count || 0), 0)

        setStats({
          activeSurveys,
          totalResponses,
          avgCompletion: activeSurveys > 0 ? Math.round((totalResponses / activeSurveys) * 100) / 100 : 0,
          recentActivity: surveys.filter((s: any) => s.status === "active").length,
        })
      }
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
              <h1 className="text-2xl font-bold text-foreground">Client Dashboard</h1>
              <p className="text-muted-foreground">View your survey results and insights</p>
            </div>
            <div className="flex gap-2">
              <Button asChild variant="outline">
                <Link href="/analytics">
                  <BarChart3 className="w-4 h-4 mr-2" />
                  Analytics
                </Link>
              </Button>
              <Button variant="outline">
                <Download className="w-4 h-4 mr-2" />
                Export Data
              </Button>
              <Button variant="outline">
                <Calendar className="w-4 h-4 mr-2" />
                Schedule Report
              </Button>
              <UserProfile />
              <Button onClick={handleSignOut} variant="destructive">
                <LogOut className="w-4 h-4 mr-2" />
                Sign Out
              </Button>
            </div>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <Card className="border-l-4 border-l-primary">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Active Surveys</CardTitle>
              <FileText className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-primary">{loading ? "..." : stats.activeSurveys}</div>
              <p className="text-xs text-muted-foreground">Currently collecting responses</p>
            </CardContent>
          </Card>

          <Card className="border-l-4 border-l-chart-2">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Responses</CardTitle>
              <BarChart3 className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-chart-2">
                {loading ? "..." : stats.totalResponses.toLocaleString()}
              </div>
              <p className="text-xs text-muted-foreground">Across all surveys</p>
            </CardContent>
          </Card>

          <Card className="border-l-4 border-l-chart-3">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Avg. Response Rate</CardTitle>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-chart-3">{loading ? "..." : `${stats.avgCompletion}%`}</div>
              <p className="text-xs text-muted-foreground">Survey completion rate</p>
            </CardContent>
          </Card>

          <Card className="border-l-4 border-l-chart-4">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">This Month</CardTitle>
              <Calendar className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-chart-4">{loading ? "..." : stats.recentActivity}</div>
              <p className="text-xs text-muted-foreground">Active this month</p>
            </CardContent>
          </Card>
        </div>

        <Tabs defaultValue="surveys" className="space-y-6">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="surveys">My Surveys</TabsTrigger>
            <TabsTrigger value="analytics">Analytics</TabsTrigger>
            <TabsTrigger value="reports">Reports</TabsTrigger>
            <TabsTrigger value="insights">Insights</TabsTrigger>
          </TabsList>

          <TabsContent value="surveys">
            <ClientSurveyList />
          </TabsContent>

          <TabsContent value="analytics">
            <SurveyAnalytics />
          </TabsContent>

          <TabsContent value="reports">
            <ReportsPanel />
          </TabsContent>

          <TabsContent value="insights">
            <Card>
              <CardHeader>
                <CardTitle>Survey Insights</CardTitle>
                <CardDescription>AI-powered insights and recommendations for your surveys</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="border rounded-lg p-4 bg-muted/50">
                  <h4 className="font-medium mb-2">Key Findings</h4>
                  <ul className="text-sm text-muted-foreground space-y-1">
                    <li>• Response rates are highest on Tuesday and Wednesday</li>
                    <li>• Questions with 3-5 options get better completion rates</li>
                    <li>• Mobile users represent 68% of your respondents</li>
                  </ul>
                </div>
                <div className="border rounded-lg p-4 bg-muted/50">
                  <h4 className="font-medium mb-2">Recommendations</h4>
                  <ul className="text-sm text-muted-foreground space-y-1">
                    <li>• Consider shortening surveys with low completion rates</li>
                    <li>• Add progress indicators to improve user experience</li>
                    <li>• Schedule survey launches for mid-week optimal engagement</li>
                  </ul>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  )
}
