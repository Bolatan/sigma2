"use client"

import { useOfflineSurvey } from "@/hooks/use-offline-survey"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { ChevronLeft, ChevronRight, Loader2, AlertTriangle } from "lucide-react"
import { QuestionRenderer } from "@/components/question-renderer"
import { useParams } from "next/navigation"
import { useEffect, useState } from "react"
import { createClient } from "@/lib/supabase/client"

export function OfflineSurveyTaker() {
  const params = useParams()
  const surveyId = params.id as string;
  const [isClient, setIsClient] = useState(false)

  useEffect(() => {
    setIsClient(true)
  }, [])

  const {
    survey,
    currentQuestion,
    currentQuestionIndex,
    isLastQuestion,
    responses,
    isSubmitting,
    isLoaded,
    error,
    updateResponse,
    goToNext,
    goToPrevious,
    submitSurvey,
    progress,
    questions
  } = useOfflineSurvey(surveyId)

  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    const fetchUser = async () => {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        setUserId(user.id);
      }
    };
    if (isClient) {
      fetchUser();
    }
  }, [isClient]);

  if (!isClient) {
    return null; // Don't render on the server
  }

  if (!isLoaded) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
        <span className="ml-4 text-muted-foreground">Loading survey...</span>
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen text-red-500">
        <AlertTriangle className="w-12 h-12 mb-4" />
        <p className="text-lg">{error}</p>
      </div>
    )
  }

  if (!survey || !currentQuestion) {
    return (
        <div className="flex flex-col items-center justify-center min-h-screen">
            <AlertTriangle className="w-12 h-12 mb-4 text-yellow-500" />
            <p className="text-lg text-muted-foreground">Survey not found or not available offline.</p>
            <p className="text-sm text-muted-foreground mt-2">Please save the survey for offline use first.</p>
        </div>
    )
  }

  const handleSubmit = () => {
    if (isLastQuestion) {
      if (userId) {
        submitSurvey(userId);
      } else {
        alert("Could not identify user. Please ensure you are logged in.");
      }
    } else {
      goToNext();
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-background to-muted">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12 max-w-3xl">
        <div className="space-y-6">
          <Card className="shadow-lg border-0 bg-card/95 backdrop-blur">
            <CardHeader className="text-center">
              <CardTitle className="text-2xl sm:text-3xl font-bold text-primary">{survey.title}</CardTitle>
              {survey.description && <CardDescription className="text-base sm:text-lg">{survey.description}</CardDescription>}
            </CardHeader>
            <CardContent className="px-4 sm:px-6 pb-6">
              <div className="space-y-2">
                <div className="flex justify-between text-sm text-muted-foreground">
                  <span>
                    Question {currentQuestionIndex + 1} of {questions.length}
                  </span>
                  <span>{Math.round(progress)}% complete</span>
                </div>
                <Progress value={progress} className="h-2" />
              </div>
            </CardContent>
          </Card>

          <Card className="shadow-lg border-0 bg-card/95 backdrop-blur">
            <CardContent className="p-4 sm:p-6 md:p-8">
              <QuestionRenderer
                question={currentQuestion}
                value={responses[currentQuestion.id]}
                onChange={(value) => updateResponse(currentQuestion.id, value)}
              />
            </CardContent>
          </Card>

          <div className="flex justify-between">
            <Button
              variant="outline"
              onClick={goToPrevious}
              disabled={currentQuestionIndex === 0}
              className="flex items-center gap-2 bg-transparent"
            >
              <ChevronLeft className="w-4 h-4" />
              Previous
            </Button>

            <Button onClick={handleSubmit} disabled={isSubmitting || (isLastQuestion && !userId)} className="flex items-center gap-2">
              {isSubmitting ? (
                "Submitting..."
              ) : isLastQuestion ? (
                "Submit Survey"
              ) : (
                <>
                  Next
                  <ChevronRight className="w-4 h-4" />
                </>
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}