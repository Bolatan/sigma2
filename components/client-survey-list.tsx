"use client"

import { useState, useEffect } from "react"
import { createClient } from "@/lib/supabase/client"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import Link from "next/link"
import { BarChart2, ExternalLink } from "lucide-react"

interface Survey {
  id: string
  title: string
  description: string
  status: "draft" | "active" | "closed"
  created_at: string
}

interface UserProfile {
  company_id: string | null
}

export function ClientSurveyList() {
  const [surveys, setSurveys] = useState<Survey[]>([])
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true)
      setError(null)
      const supabase = createClient()

      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (!user) {
        setError("You must be logged in to view surveys.")
        setLoading(false)
        return
      }

      // 1. Fetch the user's profile to get their company_id
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("company_id")
        .eq("id", user.id)
        .single()

      if (profileError || !profile) {
        setError("Could not retrieve user profile.")
        console.error("Profile fetch error:", profileError)
        setLoading(false)
        return
      }

      setUserProfile(profile)

      if (!profile.company_id) {
        setError("You are not associated with any company.")
        setLoading(false)
        return
      }

      // 2. Fetch survey IDs assigned to the user's company
      const { data: companySurveys, error: companySurveyError } = await supabase
        .from("company_surveys")
        .select("survey_id")
        .eq("company_id", profile.company_id)

      if (companySurveyError) {
        setError("Failed to fetch assigned survey IDs.")
        console.error("Company survey fetch error:", companySurveyError)
        setLoading(false)
        return
      }

      const surveyIds = companySurveys?.map((cs) => cs.survey_id).filter(Boolean)

      if (!surveyIds || surveyIds.length === 0) {
        setSurveys([])
        setLoading(false)
        return
      }

      // 3. Fetch the actual surveys using the IDs
      const { data: surveysData, error: surveysError } = await supabase
        .from("surveys")
        .select("*")
        .in("id", surveyIds)

      if (surveysError) {
        setError("Failed to fetch surveys.")
        console.error("Survey fetch error:", surveysError)
        setLoading(false)
        return
      }

      setSurveys(surveysData || [])
      setLoading(false)
    }

    fetchData()
  }, [])

  const getStatusVariant = (status: Survey["status"]) => {
    switch (status) {
      case "active":
        return "default"
      case "closed":
        return "secondary"
      case "draft":
        return "outline"
      default:
        return "secondary"
    }
  }

  if (loading) {
    return (
      <Card>
        <CardContent className="p-6 text-center text-muted-foreground">Loading your surveys...</CardContent>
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

  return (
    <Card>
      <CardHeader>
        <CardTitle>Your Assigned Surveys</CardTitle>
        <CardDescription>
          These are the surveys assigned to your company. Select a survey to view its details or to participate.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {surveys.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <p>No surveys have been assigned to your company yet.</p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Title</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Date Assigned</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {surveys.map((survey) => (
                <TableRow key={survey.id}>
                  <TableCell className="font-medium">{survey.title}</TableCell>
                  <TableCell>
                    <Badge variant={getStatusVariant(survey.status)} className="capitalize">
                      {survey.status}
                    </Badge>
                  </TableCell>
                  <TableCell>{new Date(survey.created_at).toLocaleDateString()}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end items-center gap-2">
                      <Button asChild variant="ghost" size="sm" disabled={survey.status === "draft"}>
                        <Link href={`/client/survey/${survey.id}/analytics`}>
                          <BarChart2 className="w-4 h-4 mr-2" />
                          Analytics
                        </Link>
                      </Button>
                      <Button asChild variant="outline" size="sm" disabled={survey.status !== "active"}>
                        <Link href={`/survey/${survey.id}`}>
                          Take Survey
                          <ExternalLink className="w-4 h-4 ml-2" />
                        </Link>
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  )
}