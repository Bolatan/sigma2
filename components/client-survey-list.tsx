"use client"

import { useState, useEffect } from "react"
import { createClient } from "@/lib/supabase/client"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import Link from "next/link"
import { BarChart2, ExternalLink, LogOut } from "lucide-react"
import { logout } from "@/app/auth/actions"

interface Survey {
  survey_id: string
  title: string
  description: string
  status: "draft" | "active" | "closed"
  created_at: string
}

export function ClientSurveyList() {
  const [surveys, setSurveys] = useState<Survey[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true)
      setError(null)
      const supabase = createClient()

      const { data, error } = await supabase.rpc("get_surveys_for_client")

      if (error) {
        setError("Failed to fetch surveys. Please try again later.")
        console.error("Survey fetch error:", error)
        setLoading(false)
        return
      }

      setSurveys(data || [])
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
      <CardHeader className="flex flex-row items-center justify-between">
        <div>
          <CardTitle>Your Assigned Surveys</CardTitle>
          <CardDescription>
            These are the surveys assigned to your company. Select a survey to view its details or to participate.
          </CardDescription>
        </div>
        <Button
          onClick={async () => {
            await logout()
          }}
          variant="destructive"
        >
          <LogOut className="w-4 h-4 mr-2" />
          Sign Out
        </Button>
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
                <TableRow key={survey.survey_id}>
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
                        <Link href={`/client/survey/${survey.survey_id}/analytics`}>
                          <BarChart2 className="w-4 h-4 mr-2" />
                          Analytics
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