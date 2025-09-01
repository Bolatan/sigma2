"use client"

import { useState, useEffect } from "react"
import { createClient } from "@/lib/supabase/client"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { BarChart3, Share2, Calendar } from "lucide-react"
import Link from "next/link"

interface ClientSurvey {
  id: string
  title: string
  description: string
  status: "draft" | "active" | "paused" | "completed"
  created_at: string
  published_at: string
  expires_at: string
  survey_responses: { count: number }[]
  questions: { count: number }[]

}

export function ClientSurveyList() {
  const [surveys, setSurveys] = useState<ClientSurvey[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchClientSurveys()
  }, [])

  const fetchClientSurveys = async () => {
    const supabase = createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      setLoading(false)
      return
    }

    // First, get the client's company_id from their profile
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("company_id")
      .eq("id", user.id)
      .single()

    if (profileError || !profile || !profile.company_id) {
      console.error("Could not fetch client profile or company_id:", profileError)
      setLoading(false)
      return
    }

    // Now, fetch surveys assigned to that company
    const { data, error } = await supabase
      .from("surveys")
      .select(
        `
        id,
        title,
        description,
        status,
        created_at,
        published_at,
        expires_at,
        questions(count),
        survey_responses(count)
      `
      )
      .eq("company_id", profile.company_id)
      .order("created_at", { ascending: false })


    if (!error && data) {
      setSurveys(data as any)
    }
    setLoading(false)
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case "active":
        return "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300"
      case "draft":
        return "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-300"
      case "paused":
        return "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300"
      case "completed":
        return "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300"
      default:
        return "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-300"
    }
  }

  const getCompletionRate = (responses: number, questions: number) => {
    if (questions === 0) return 0
    return Math.min((responses / (questions * 10)) * 100, 100) // Assuming target of 10 responses per question
  }

  const groupedSurveys = surveys.reduce(
    (acc, survey) => {
      const project = survey.project_name || "General"
      if (!acc[project]) {
        acc[project] = []
      }
      acc[project].push(survey)
      return acc
    },
    {} as Record<string, ClientSurvey[]>,
  )

  if (loading) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="text-center text-muted-foreground">Loading your surveys...</div>
        </CardContent>
      </Card>
    )
  }

  if (surveys.length === 0) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="text-center space-y-4">
            <div className="text-muted-foreground">No surveys assigned to your company yet</div>
            <p className="text-sm text-muted-foreground">
              Contact your administrator if you believe this is an error.
            </p>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      {surveys.map((survey) => {
        const completionRate = getCompletionRate(
          survey.survey_responses[0]?.count || 0,
          survey.questions[0]?.count || 0
        )
        const isExpired = survey.expires_at && new Date(survey.expires_at) < new Date()

        return (
          <Card key={survey.id} className="hover:shadow-md transition-shadow">
            <CardHeader>
              <div className="flex items-start justify-between">
                <div className="space-y-2 flex-1">
                  <div className="flex items-center gap-3">
                    <CardTitle className="text-lg">{survey.title}</CardTitle>
                    <Badge className={getStatusColor(survey.status)}>{isExpired ? "Expired" : survey.status}</Badge>
                  </div>
                  <CardDescription className="text-base">
                    {survey.description || "No description provided"}
                  </CardDescription>
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" asChild>
                    <Link href={`/client/surveys/${survey.id}/results`}>
                      <BarChart3 className="w-4 h-4 mr-2" />
                      View Results
                    </Link>
                  </Button>
                  {survey.status === "active" && (
                    <Button variant="outline" size="sm">
                      <Share2 className="w-4 h-4 mr-2" />
                      Share
                    </Button>
                  )}
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                <div>
                  <span className="text-muted-foreground">Questions:</span>
                  <div className="font-medium">{survey.questions[0]?.count || 0}</div>
                </div>
                <div>
                  <span className="text-muted-foreground">Responses:</span>
                  <div className="font-medium">{survey.survey_responses[0]?.count || 0}</div>
                </div>
                <div>
                  <span className="text-muted-foreground">Created:</span>
                  <div className="font-medium">{new Date(survey.created_at).toLocaleDateString()}</div>
                </div>
                <div>
                  <span className="text-muted-foreground">Status:</span>
                  <div className="font-medium capitalize">{isExpired ? "Expired" : survey.status}</div>
                </div>
              </div>

              {survey.status === "active" && (
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Response Progress</span>
                    <span className="font-medium">{Math.round(completionRate)}%</span>
                  </div>
                  <Progress value={completionRate} className="h-2" />
                </div>
              )}

              {survey.expires_at && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Calendar className="w-4 h-4" />
                  <span>
                    {isExpired
                      ? `Expired on ${new Date(survey.expires_at).toLocaleDateString()}`
                      : `Expires on ${new Date(survey.expires_at).toLocaleDateString()}`}
                  </span>
                </div>
              )}
            </CardContent>
          </Card>
        )
      })}

    </div>
  )
}
