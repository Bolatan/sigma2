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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { QuestionRenderer } from "./question-renderer"

interface ClientSurveyAnalyticsProps {
  surveyId: string
}

interface Question {
  id: string
  question_text: string
  question_type: string
  options: string[]
  required: boolean
  settings: Record<string, any>
}

interface AnalyticsData {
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

interface SurveyData {
  id: string
  title: string
  description: string
  questions: Question[]
}

const COLORS = ["#8884d8", "#82ca9d", "#ffc658", "#ff7300", "#00ff00", "#ff00ff"]

export function ClientSurveyAnalytics({ surveyId }: ClientSurveyAnalyticsProps) {
  const [survey, setSurvey] = useState<SurveyData | null>(null)
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [answers, setAnswers] = useState<Record<string, any>>({})

  useEffect(() => {
    fetchData()
  }, [surveyId])

  const handleAnswerChange = (questionId: string, value: any) => {
    setAnswers((prev) => ({ ...prev, [questionId]: value }))
  }

  const fetchData = async () => {
    setLoading(true)
    setError(null)
    const supabase = createClient()

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) throw new Error("You must be logged in to view analytics.")

      const { data: surveyData, error: surveyError } = await supabase
        .from("surveys")
        .select(
          `
          id,
          title,
          description,
          questions (
            id,
            question_text,
            question_type,
            options,
            required,
            settings,
            order_index
          ),
          survey_responses (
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
          )
        `
        )
        .eq("id", surveyId)
        .order("order_index", { foreignTable: "questions" })
        .single()

      if (surveyError) {
        console.error("Error fetching survey analytics:", surveyError)
        throw new Error("Could not fetch survey analytics. You may not have access.")
      }
      if (!surveyData) throw new Error("Survey not found or you do not have access.")

      setSurvey(surveyData)
      const responses = surveyData.survey_responses || []
      const totalResponses = responses.length
      const completedResponses = responses.filter((r) => r.completed_at).length
      const completionRate = totalResponses > 0 ? (completedResponses / totalResponses) * 100 : 0
      const responsesByDay = responses.reduce((acc: Record<string, number>, response) => {
        const date = new Date(response.started_at).toLocaleDateString()
        acc[date] = (acc[date] || 0) + 1
        return acc
      }, {})
      const responsesByDayArray = Object.entries(responsesByDay).map(([date, count]) => ({
        date,
        responses: count,
      }))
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
        totalResponses,
        completionRate,
        avgTimeSpent: 0,
        responsesByDay: responsesByDayArray,
        questionAnalytics,
      })
    } catch (error: any) {
      setError(error.message)
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <Card>
        <CardContent className="p-6 text-center text-muted-foreground">Loading survey data...</CardContent>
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

  if (!analytics || !survey) {
    return (
      <Card>
        <CardContent className="p-6 text-center text-muted-foreground">No data available for this survey.</CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Analytics for: {survey.title}</CardTitle>
          <CardDescription>{survey.description}</CardDescription>
        </CardHeader>
      </Card>

      <Tabs defaultValue="analytics">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="analytics">Analytics</TabsTrigger>
          <TabsTrigger value="questions">Survey Questions</TabsTrigger>
        </TabsList>
        <TabsContent value="analytics" className="mt-6 space-y-6">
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
        </TabsContent>
        <TabsContent value="questions" className="mt-6">
          <Card>
            <CardContent className="p-6 space-y-8">
              {survey.questions.map((question) => (
                <QuestionRenderer
                  key={question.id}
                  question={question}
                  value={answers[question.id]}
                  onChange={(value) => handleAnswerChange(question.id, value)}
                />
              ))}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}