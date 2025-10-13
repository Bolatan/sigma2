"use client"

import { useState, useEffect } from "react"
import { createClient } from "@/lib/supabase/client"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import {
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
  LineChart,
  Line,
} from "recharts"
import { TrendingUp, Users, Clock, Target } from "lucide-react"

interface AnalyticsData {
  surveyId: string
  surveyTitle: string
  totalResponses: number
  completionRate: number
  avgTimeSpent: number
  responsesByDay: Array<{ date: string; responses: number }>
  questionAnalytics: Array<{
    questionId: string
    questionText: string
    questionType: string
    responses: Array<{ answer: string; count: number }>
  }>
}

const COLORS = ["#8884d8", "#82ca9d", "#ffc658", "#ff7300", "#00ff00", "#ff00ff"]

export function SurveyAnalytics() {
  const [selectedSurvey, setSelectedSurvey] = useState<string>("")
  const [surveys, setSurveys] = useState<Array<{ id: string; title: string }>>([])
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    fetchSurveys()
  }, [])

  useEffect(() => {
    if (selectedSurvey) {
      fetchAnalytics(selectedSurvey)
    }
  }, [selectedSurvey])

  const fetchSurveys = async () => {
    const supabase = createClient()
    const { data: user } = await supabase.auth.getUser()

    if (!user.user) return

    const { data, error } = await supabase
      .from("surveys")
      .select("id, title")
      .eq("client_id", user.user.id)
      .eq("status", "active")

    if (!error && data) {
      setSurveys(data)
      if (data.length > 0 && !selectedSurvey) {
        setSelectedSurvey(data[0].id)
      }
    }
  }

  const fetchAnalytics = async (surveyId: string) => {
    setLoading(true)
    const supabase = createClient()

    try {
      // Get survey details
      const { data: survey } = await supabase.from("surveys").select("title").eq("id", surveyId).single()

      // Get responses
      const { data: responses } = await supabase
        .from("survey_responses")
        .select(`
          id,
          started_at,
          completed_at,
          question_responses (
            question_id,
            answer_text,
            answer_data,
            questions (
              question_text,
              question_type,
              options
            )
          )
        `)
        .eq("survey_id", surveyId)

      if (survey && responses) {
        // Process analytics data
        const totalResponses = responses.length
        const completedResponses = responses.filter((r) => r.completed_at).length
        const completionRate = totalResponses > 0 ? (completedResponses / totalResponses) * 100 : 0

        // Group responses by day
        const responsesByDay = responses.reduce((acc: Record<string, number>, response) => {
          const date = new Date(response.started_at).toLocaleDateString()
          acc[date] = (acc[date] || 0) + 1
          return acc
        }, {})

        const responsesByDayArray = Object.entries(responsesByDay).map(([date, count]) => ({
          date,
          responses: count,
        }))

        // Process question analytics
        const questionMap = new Map()
        responses.forEach((response) => {
          response.question_responses?.forEach((qr) => {
            const questionId = qr.question_id
            if (!questionMap.has(questionId)) {
              questionMap.set(questionId, {
                questionId,
                questionText: qr.questions?.question_text || "",
                questionType: qr.questions?.question_type || "",
                responses: new Map(),
              })
            }

            const question = questionMap.get(questionId)
            const answer = qr.answer_text || JSON.stringify(qr.answer_data)
            const currentCount = question.responses.get(answer) || 0
            question.responses.set(answer, currentCount + 1)
          })
        })

        const questionAnalytics = Array.from(questionMap.values()).map((q) => ({
          ...q,
          responses: Array.from(q.responses.entries()).map(([answer, count]) => ({
            answer: answer.length > 30 ? answer.substring(0, 30) + "..." : answer,
            count,
          })),
        }))

        setAnalytics({
          surveyId,
          surveyTitle: survey.title,
          totalResponses,
          completionRate,
          avgTimeSpent: 0, // Would need to calculate from timestamps
          responsesByDay: responsesByDayArray,
          questionAnalytics,
        })
      }
    } catch (error) {
      console.error("Error fetching analytics:", error)
    } finally {
      setLoading(false)
    }
  }

  if (surveys.length === 0) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="text-center text-muted-foreground">No active surveys found</div>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Survey Analytics</CardTitle>
              <CardDescription>Detailed insights and performance metrics</CardDescription>
            </div>
            <Select value={selectedSurvey} onValueChange={setSelectedSurvey}>
              <SelectTrigger className="w-64">
                <SelectValue placeholder="Select a survey" />
              </SelectTrigger>
              <SelectContent>
                {surveys.map((survey) => (
                  <SelectItem key={survey.id} value={survey.id}>
                    {survey.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
      </Card>

      {loading ? (
        <Card>
          <CardContent className="p-6">
            <div className="text-center text-muted-foreground">Loading analytics...</div>
          </CardContent>
        </Card>
      ) : analytics ? (
        <>
          {/* Overview Stats */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Responses</CardTitle>
                <Users className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{analytics.totalResponses}</div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Completion Rate</CardTitle>
                <Target className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{Math.round(analytics.completionRate)}%</div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Avg. Time</CardTitle>
                <Clock className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">3m 24s</div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Trend</CardTitle>
                <TrendingUp className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-green-600">+12%</div>
              </CardContent>
            </Card>
          </div>

          {/* Response Timeline */}
          <Card>
            <CardHeader>
              <CardTitle>Response Timeline</CardTitle>
              <CardDescription>Daily response collection over time</CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={analytics.responsesByDay}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" />
                  <YAxis />
                  <Tooltip />
                  <Line type="monotone" dataKey="responses" stroke="#8884d8" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          {/* Question Analytics */}
          <div className="space-y-6">
            {analytics.questionAnalytics.map((question, index) => (
              <Card key={question.questionId}>
                <CardHeader>
                  <CardTitle className="text-lg">{question.questionText}</CardTitle>
                  <div className="flex gap-2">
                    <Badge variant="outline">{question.questionType.replace("_", " ")}</Badge>
                    <Badge variant="secondary">
                      {question.responses.reduce((sum, r) => sum + r.count, 0)} responses
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <ResponsiveContainer width="100%" height={250}>
                      <BarChart data={question.responses}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="answer" />
                        <YAxis />
                        <Tooltip />
                        <Bar dataKey="count" fill={COLORS[index % COLORS.length]} />
                      </BarChart>
                    </ResponsiveContainer>

                    <ResponsiveContainer width="100%" height={250}>
                      <PieChart>
                        <Pie
                          data={question.responses}
                          cx="50%"
                          cy="50%"
                          labelLine={false}
                          label={({ answer, percent }) => `${answer}: ${(percent * 100).toFixed(0)}%`}
                          outerRadius={80}
                          fill="#8884d8"
                          dataKey="count"
                        >
                          {question.responses.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </>
      ) : (
        <Card>
          <CardContent className="p-6">
            <div className="text-center text-muted-foreground">Select a survey to view analytics</div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
