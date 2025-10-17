"use client"

import { useState, useEffect } from "react"
import { useParams } from "next/navigation"
import { useOnlineStatus } from "@/hooks/use-online-status"
import { useUserRole } from "@/hooks/use-user-role"
import { SurveyTaker } from "@/components/survey-taker"
import { OfflineSurveyTaker } from "@/components/offline-survey-taker"
import { SurveyViewer } from "@/components/survey-viewer"
import { createClient } from "@/lib/supabase/client"
import { Loader2, AlertCircle } from "lucide-react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import Link from "next/link"
import { Button } from "./ui/button"

export function SurveyDisplay() {
  const isOnline = useOnlineStatus()
  const { role, loading: roleLoading } = useUserRole()
  const [survey, setSurvey] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)
  const params = useParams()
  const id = params.id as string

  useEffect(() => {
    if (isOnline) {
      const fetchSurvey = async () => {
        setLoading(true);
        const supabase = createClient()
        const { data: { session } } = await supabase.auth.getSession();
        const user = session?.user;

        let query = supabase
          .from("surveys")
          .select(`
            id,
            title,
            description,
            status,
            settings,
            questions (
              id,
              question_text,
              question_type,
              options,
              required,
              settings,
              order_index
            )
          `)
          .eq("id", id)

        // For unauthenticated users, only show active surveys.
        // For authenticated users, RLS will handle access control.
        if (!user) {
          query = query.eq("status", "active");
        }

        const { data, error } = await query.single()

        if (error) {
          if (error.code === 'PGRST116') {
            setNotFound(true);
          } else {
            console.warn("An error occurred fetching the survey, attempting offline fallback.", error);
          }
        } else if (!data) {
            setNotFound(true);
        } else {
          const sortedQuestions = data.questions?.sort((a, b) => a.order_index - b.order_index) || []
          setSurvey({ ...data, questions: sortedQuestions })
        }
        setLoading(false)
      }

      fetchSurvey()
    } else {
      setLoading(false)
    }
  }, [id, isOnline])

  if (loading || roleLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
        <span className="ml-4 text-muted-foreground">Loading survey...</span>
      </div>
    )
  }

  if (notFound) {
    return (
        <div className="min-h-screen bg-gradient-to-br from-background to-muted flex items-center justify-center p-4">
        <div className="w-full max-w-md">
          <Card className="shadow-xl border-0 bg-card/95 backdrop-blur text-center">
            <CardHeader className="space-y-4">
              <div className="mx-auto w-16 h-16 bg-destructive/10 rounded-full flex items-center justify-center">
                <AlertCircle className="w-8 h-8 text-destructive" />
              </div>
              <CardTitle className="text-2xl font-bold">Survey Not Found</CardTitle>
              <CardDescription className="text-muted-foreground">
                The survey you're looking for doesn't exist or is no longer available
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                This could happen if the survey has been removed, expired, or the link is incorrect.
              </p>
              <Button asChild className="w-full">
                <Link href="/">Return to Home</Link>
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    )
  }

  if (role === 'client') {
    return survey ? <SurveyViewer survey={survey} /> : null
  }

  return isOnline && survey ? <SurveyTaker survey={survey} /> : <OfflineSurveyTaker />
}