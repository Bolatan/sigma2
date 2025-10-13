"use client"

import { useState, useEffect } from "react"
import { createClient } from "@/lib/supabase/client"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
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

interface ClientSurveyAnalyticsProps {
  surveyId: string
}

interface AnalyticsData {
  surveyTitle: string
  totalResponses: number
  completionRate: number
  avgTimeSpent: number // This is a placeholder for now
  responsesByDay: Array<{ date: string; responses: number }>
  questionAnalytics: Array<{
    questionId: string
    questionText: string
    questionType: string
    responses: Array<{ answer: string; count: number }>
  }>
}

const COLORS = ["#8884d8", "#82ca9d", "#ffc658", "#ff7300", "#00ff00", "#ff00ff"]

export function ClientSurveyAnalytics({ surveyId }: ClientSurveyAnalyticsProps) {
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [surveyTitle, setSurveyTitle] = useState<string>("")

  useEffect(() => {
    fetchAnalytics()
  }, [surveyId])

  const fetchAnalytics = async () => {
    setLoading(true)
    setError(null)
    const supabase = createClient()

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (!user) {
        throw new Error("You must be logged in to view analytics.")
      }

      // Security Check: Verify the user's company has access to this survey
      const { data: profile } = await supabase.from("profiles").select("company_id").eq("id", user.id).single()

      if (!profile || !profile.company_id) {
        throw new Error("User profile not found or not associated with a company.")
      }

      const { data: companySurvey, error: accessError } = await supabase
        .from("company_surveys")
        .select("survey_id")
        .eq("survey_id", surveyId)
        .eq("company_id", profile.company_id)
        .single()

      if (accessError || !companySurvey) {
        throw new Error("You do not have access to this survey's analytics.")
      }

      // Get survey details
      const { data: survey, error: surveyError } = await supabase
        .from("surveys")
        .select("title")
        .eq("id", surveyId)
        .single()

      if (surveyError || !survey) {
        throw new Error("Survey not found.")
      }
      setSurveyTitle(survey.title)

      // Get responses
      const { data: responses, error: responsesError } = await supabase
        .from("survey_responses")
        .select(
          `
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
        `
        )
        .eq("survey_id", surveyId)

      if (responsesError) {
        throw responsesError
      }

      if (responses) {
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
            if (!qr.questions) return
            const questionId = qr.question_id
            if (!questionMap.has(questionId)) {
              questionMap.set(questionId, {
                questionId,
                questionText: qr.questions.question_text || "",
                questionType: qr.questions.question_type || "",
                responses: new Map(),
              })
            }

            const question = questionMap.get(questionId)
            const answer = qr.answer_text || JSON.stringify(qr.answer_data) || "No Answer"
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
          surveyTitle: survey.title,
          totalResponses,
          completionRate,
          avgTimeSpent: 0, // Placeholder
          responsesByDay: responsesByDayArray,
          questionAnalytics,
        })
      }
    } catch (error: any) {
      setError(error.message)
      console.error("Error fetching analytics:", error)
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <Card>
        <CardContent className="p-6 text-center text-muted-foreground">Loading analytics...</CardContent>
      </Card>
    )
  }

  if (error) {
    return (
      <Card>
        <CardContent className="p-6 text-center text-red-500">{error}</CardContent>
      </Card>
    )
  }

  if (!analytics) {
    return (
      <Card>
        <CardContent className="p-6 text-center text-muted-foreground">No analytics data available for this survey.</CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Analytics for: {surveyTitle}</CardTitle>
          <CardDescription>Detailed insights and performance metrics for your survey.</CardDescription>
        </CardHeader>
      </Card>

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
            <div className="text-2xl font-bold">N/A</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Trend</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-gray-500">N/A</div>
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
              <YAxis allowDecimals={false} />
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
                <Badge variant="outline">{question.questionType.replace(/_/g, " ")}</Badge>
                <Badge variant="secondary">
                  {question.responses.reduce((sum, r) => sum + r.count, 0)} responses
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              {question.responses.length > 0 ? (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <ResponsiveContainer width="100%" height={250}>
                    <BarChart data={question.responses}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="answer" />
                      <YAxis allowDecimals={false} />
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
              ) : (
                <p className="text-muted-foreground">No responses for this question yet.</p>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}