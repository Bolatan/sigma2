"use client"

import { useState, useEffect } from "react"
import { createClient } from "@/lib/supabase/client"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import {
  LineChart,
  Line,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
} from "recharts"
import {
  TrendingUp,
  TrendingDown,
  Users,
  Clock,
  Target,
  Zap,
  AlertTriangle,
  CheckCircle,
  BarChart3,
  Calendar,
} from "lucide-react"

const COLORS = ["#8884d8", "#82ca9d", "#ffc658", "#ff7300", "#00ff00", "#ff00ff"]

interface AnalyticsData {
  surveys: Array<{ id: string; title: string }>
  metrics: {
    totalResponses: number
    avgCompletionRate: number
    avgResponseTime: number
    trendDirection: "up" | "down" | "stable"
    trendPercentage: number
  }
  timeSeriesData: Array<{
    date: string
    responses: number
    completionRate: number
    avgTime: number
  }>
  surveyComparison: Array<{
    surveyTitle: string
    responses: number
    completionRate: number
    satisfaction: number
  }>
  insights: Array<{
    id: string
    type: "trend" | "anomaly" | "recommendation" | "benchmark"
    title: string
    description: string
    confidence: number
    priority: "high" | "medium" | "low"
  }>
}

export function AdvancedAnalytics() {
  const [selectedTimeRange, setSelectedTimeRange] = useState("30d")
  const [selectedSurveys, setSelectedSurveys] = useState<string[]>([])
  const [analyticsData, setAnalyticsData] = useState<AnalyticsData | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchAnalyticsData()
  }, [selectedTimeRange, selectedSurveys])

  const fetchAnalyticsData = async () => {
    setLoading(true)
    const supabase = createClient()

    try {
      // Fetch surveys
      const { data: surveys } = await supabase.from("surveys").select("id, title").eq("status", "active")

      const { data: stats, error } = await supabase.rpc("get_dashboard_stats").single()
      if (error) {
        console.error("Error fetching dashboard stats:", error)
      }

      const mockData: AnalyticsData = {
        surveys: surveys || [],
        metrics: {
          totalResponses: stats?.total_responses ?? 12847,
          avgCompletionRate: stats?.completion_rate ?? 87.3,
          avgResponseTime: 3.2,
          trendDirection: "up",
          trendPercentage: 12.5,
        },
        timeSeriesData: [
          { date: "2024-01-01", responses: 120, completionRate: 85, avgTime: 3.1 },
          { date: "2024-01-02", responses: 145, completionRate: 88, avgTime: 3.0 },
          { date: "2024-01-03", responses: 132, completionRate: 86, avgTime: 3.2 },
          { date: "2024-01-04", responses: 167, completionRate: 89, avgTime: 2.9 },
          { date: "2024-01-05", responses: 189, completionRate: 91, avgTime: 2.8 },
          { date: "2024-01-06", responses: 156, completionRate: 87, avgTime: 3.1 },
          { date: "2024-01-07", responses: 178, completionRate: 90, avgTime: 2.9 },
        ],
        surveyComparison: [
          { surveyTitle: "Customer Satisfaction Q4", responses: 2847, completionRate: 92, satisfaction: 4.2 },
          { surveyTitle: "Product Feedback Survey", responses: 1923, completionRate: 88, satisfaction: 3.8 },
          { surveyTitle: "Brand Awareness Study", responses: 3421, completionRate: 85, satisfaction: 4.0 },
          { surveyTitle: "Market Research Q4", responses: 1567, completionRate: 90, satisfaction: 4.1 },
        ],
        insights: [
          {
            id: "1",
            type: "trend",
            title: "Response Rate Increasing",
            description: "Survey response rates have increased by 12% over the last 30 days",
            confidence: 0.92,
            priority: "high",
          },
          {
            id: "2",
            type: "recommendation",
            title: "Optimize Survey Length",
            description: "Surveys with 8-12 questions show 15% higher completion rates",
            confidence: 0.87,
            priority: "medium",
          },
          {
            id: "3",
            type: "anomaly",
            title: "Weekend Response Drop",
            description: "Response rates drop by 35% on weekends compared to weekdays",
            confidence: 0.95,
            priority: "low",
          },
          {
            id: "4",
            type: "benchmark",
            title: "Above Industry Average",
            description: "Your completion rate of 87% is 23% above industry benchmark",
            confidence: 0.89,
            priority: "high",
          },
        ],
      }

      setAnalyticsData(mockData)
    } catch (error) {
      console.error("Error fetching analytics data:", error)
    } finally {
      setLoading(false)
    }
  }

  const getInsightIcon = (type: string) => {
    switch (type) {
      case "trend":
        return <TrendingUp className="w-4 h-4" />
      case "anomaly":
        return <AlertTriangle className="w-4 h-4" />
      case "recommendation":
        return <Zap className="w-4 h-4" />
      case "benchmark":
        return <Target className="w-4 h-4" />
      default:
        return <BarChart3 className="w-4 h-4" />
    }
  }

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case "high":
        return "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300"
      case "medium":
        return "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300"
      case "low":
        return "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300"
      default:
        return "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-300"
    }
  }

  if (loading) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="text-center text-muted-foreground">Loading advanced analytics...</div>
        </CardContent>
      </Card>
    )
  }

  if (!analyticsData) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="text-center text-muted-foreground">No analytics data available</div>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      {/* Controls */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Advanced Analytics</CardTitle>
              <CardDescription>Deep insights and performance analysis</CardDescription>
            </div>
            <div className="flex gap-2">
              <Select value={selectedTimeRange} onValueChange={setSelectedTimeRange}>
                <SelectTrigger className="w-32">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="7d">Last 7 days</SelectItem>
                  <SelectItem value="30d">Last 30 days</SelectItem>
                  <SelectItem value="90d">Last 90 days</SelectItem>
                  <SelectItem value="1y">Last year</SelectItem>
                </SelectContent>
              </Select>
              <Button variant="outline">
                <Calendar className="w-4 h-4 mr-2" />
                Custom Range
              </Button>
            </div>
          </div>
        </CardHeader>
      </Card>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <Card className="border-l-4 border-l-primary">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Responses</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-primary">
              {analyticsData.metrics.totalResponses.toLocaleString()}
            </div>
            <div className="flex items-center text-xs text-muted-foreground">
              {analyticsData.metrics.trendDirection === "up" ? (
                <TrendingUp className="w-3 h-3 mr-1 text-green-600" />
              ) : (
                <TrendingDown className="w-3 h-3 mr-1 text-red-600" />
              )}
              {analyticsData.metrics.trendPercentage}% from last period
            </div>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-chart-2">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Avg. Completion Rate</CardTitle>
            <Target className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-chart-2">{analyticsData.metrics.avgCompletionRate}%</div>
            <Progress value={analyticsData.metrics.avgCompletionRate} className="h-2 mt-2" />
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-chart-3">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Avg. Response Time</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-chart-3">{analyticsData.metrics.avgResponseTime}m</div>
            <p className="text-xs text-muted-foreground">Minutes per survey</p>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-chart-4">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Performance Score</CardTitle>
            <CheckCircle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-chart-4">94</div>
            <p className="text-xs text-muted-foreground">Overall performance</p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="trends" className="space-y-6">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="trends">Trends</TabsTrigger>
          <TabsTrigger value="comparison">Comparison</TabsTrigger>
          <TabsTrigger value="insights">Insights</TabsTrigger>
          <TabsTrigger value="performance">Performance</TabsTrigger>
        </TabsList>

        <TabsContent value="trends" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Response Trends</CardTitle>
              <CardDescription>Response patterns over time</CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={400}>
                <AreaChart data={analyticsData.timeSeriesData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" />
                  <YAxis />
                  <Tooltip />
                  <Area type="monotone" dataKey="responses" stackId="1" stroke="#8884d8" fill="#8884d8" />
                </AreaChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Completion Rate Trends</CardTitle>
              <CardDescription>Survey completion rates over time</CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={analyticsData.timeSeriesData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" />
                  <YAxis />
                  <Tooltip />
                  <Line type="monotone" dataKey="completionRate" stroke="#82ca9d" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="comparison" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Survey Performance Comparison</CardTitle>
              <CardDescription>Compare performance across different surveys</CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={400}>
                <BarChart data={analyticsData.surveyComparison}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="surveyTitle" />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="responses" fill="#8884d8" />
                  <Bar dataKey="completionRate" fill="#82ca9d" />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Satisfaction Scores</CardTitle>
              <CardDescription>Average satisfaction ratings by survey</CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={300}>
                <RadarChart data={analyticsData.surveyComparison}>
                  <PolarGrid />
                  <PolarAngleAxis dataKey="surveyTitle" />
                  <PolarRadiusAxis angle={90} domain={[0, 5]} />
                  <Radar name="Satisfaction" dataKey="satisfaction" stroke="#8884d8" fill="#8884d8" fillOpacity={0.6} />
                </RadarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="insights" className="space-y-6">
          <div className="grid gap-4">
            {analyticsData.insights.map((insight) => (
              <Card key={insight.id} className="hover:shadow-md transition-shadow">
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      {getInsightIcon(insight.type)}
                      <div>
                        <CardTitle className="text-lg">{insight.title}</CardTitle>
                        <CardDescription>{insight.description}</CardDescription>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge className={getPriorityColor(insight.priority)}>{insight.priority}</Badge>
                      <Badge variant="outline">{Math.round(insight.confidence * 100)}% confidence</Badge>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center justify-between">
                    <div className="text-sm text-muted-foreground">
                      Confidence Score: {Math.round(insight.confidence * 100)}%
                    </div>
                    <Progress value={insight.confidence * 100} className="w-32 h-2" />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="performance" className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Response Distribution</CardTitle>
                <CardDescription>Response volume by survey</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <PieChart>
                    <Pie
                      data={analyticsData.surveyComparison}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      label={({ surveyTitle, percent }) => `${surveyTitle}: ${(percent * 100).toFixed(0)}%`}
                      outerRadius={80}
                      fill="#8884d8"
                      dataKey="responses"
                    >
                      {analyticsData.surveyComparison.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Performance Metrics</CardTitle>
                <CardDescription>Key performance indicators</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span>Response Rate</span>
                    <span className="font-medium">87%</span>
                  </div>
                  <Progress value={87} className="h-2" />
                </div>
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span>Completion Rate</span>
                    <span className="font-medium">92%</span>
                  </div>
                  <Progress value={92} className="h-2" />
                </div>
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span>Data Quality</span>
                    <span className="font-medium">95%</span>
                  </div>
                  <Progress value={95} className="h-2" />
                </div>
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span>User Satisfaction</span>
                    <span className="font-medium">89%</span>
                  </div>
                  <Progress value={89} className="h-2" />
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}
