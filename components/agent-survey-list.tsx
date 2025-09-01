"use client"

import { useState, useEffect } from "react"
import { createClient } from "@/lib/supabase/client"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { ArrowRight } from "lucide-react"
import Link from "next/link"

interface AgentSurvey {
  id: string
  title: string
  description: string
  project_name: string | null
  questions_count: number
}

export function AgentSurveyList() {
  const [surveys, setSurveys] = useState<AgentSurvey[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchActiveSurveys()
  }, [])

  const fetchActiveSurveys = async () => {
    const supabase = createClient()
    const { data, error } = await supabase
      .from("surveys")
      .select(`
        id,
        title,
        description,
        project:projects(name),
        questions(count)
      `)
      .eq("status", "active")
      .order("created_at", { ascending: false })

    if (!error && data) {
      const formattedData = data.map((s: any) => ({
        id: s.id,
        title: s.title,
        description: s.description,
        project_name: s.project?.name,
        questions_count: s.questions[0]?.count || 0,
      }));
      setSurveys(formattedData as any)
    }
    setLoading(false)
  }

  if (loading) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="text-center text-muted-foreground">Loading available surveys...</div>
        </CardContent>
      </Card>
    )
  }

  if (surveys.length === 0) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="text-center space-y-4">
            <div className="text-muted-foreground">No active surveys available at the moment.</div>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-4">
      {surveys.map((survey) => (
        <Card key={survey.id}>
          <CardHeader>
            <div className="flex items-start justify-between">
              <div className="space-y-1">
                <CardTitle className="text-lg">{survey.title}</CardTitle>
                <CardDescription>{survey.description || "No description"}</CardDescription>
              </div>
              <Button asChild>
                <Link href={`/survey/${survey.id}`}>
                  Take Survey
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Link>
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between text-sm text-muted-foreground">
              <div className="flex items-center gap-4">
                <span>{survey.questions_count} questions</span>
                {survey.project_name && <Badge variant="outline">{survey.project_name}</Badge>}
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}
