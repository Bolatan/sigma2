"use client"

import { useState } from "react"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { useRouter } from "next/navigation"
import { QuestionRenderer } from "@/components/question-renderer"

interface Question {
  id: string
  question_text: string
  question_type: string
  options: string[]
  required: boolean
  settings: Record<string, any>
  order_index: number
}

interface Survey {
  id: string
  title: string
  description: string
  questions: Question[]
}

interface SurveyTakerProps {
  survey: Survey
}

export function SurveyTaker({ survey }: SurveyTakerProps) {
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0)
  const [responses, setResponses] = useState<Record<string, any>>({})
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const router = useRouter()

  const currentQuestion = survey.questions[currentQuestionIndex]
  const isLastQuestion = currentQuestionIndex === survey.questions.length - 1
  const progress = ((currentQuestionIndex + 1) / survey.questions.length) * 100

  const updateResponse = (questionId: string, value: any) => {
    setResponses((prev) => ({
      ...prev,
      [questionId]: value,
    }))
    // Clear error when user provides an answer
    if (errors[questionId]) {
      setErrors((prev) => {
        const newErrors = { ...prev }
        delete newErrors[questionId]
        return newErrors
      })
    }
  }

  const validateCurrentQuestion = () => {
    if (currentQuestion.required && !responses[currentQuestion.id]) {
      setErrors((prev) => ({
        ...prev,
        [currentQuestion.id]: "This question is required",
      }))
      return false
    }
    return true
  }

  const goToNext = () => {
    if (!validateCurrentQuestion()) return

    if (isLastQuestion) {
      submitSurvey()
    } else {
      setCurrentQuestionIndex(currentQuestionIndex + 1)
    }
  }

  const goToPrevious = () => {
    if (currentQuestionIndex > 0) {
      setCurrentQuestionIndex(currentQuestionIndex - 1)
    }
  }

  const submitSurvey = async () => {
    // Validate all required questions
    const newErrors: Record<string, string> = {}
    survey.questions.forEach((question) => {
      if (question.required && !responses[question.id]) {
        newErrors[question.id] = "This question is required"
      }
    })

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors)
      // Go to first question with error
      const firstErrorIndex = survey.questions.findIndex((q) => newErrors[q.id])
      if (firstErrorIndex !== -1) {
        setCurrentQuestionIndex(firstErrorIndex)
      }
      return
    }

    setIsSubmitting(true)
    const supabase = createClient()

    try {
      // Create survey response
      const { data: surveyResponse, error: responseError } = await supabase
        .from("survey_responses")
        .insert({
          survey_id: survey.id,
          respondent_data: {
            user_agent: navigator.userAgent,
            timestamp: new Date().toISOString(),
          },
          completed_at: new Date().toISOString(),
        })
        .select()
        .single()

      if (responseError) throw responseError

      // Create question responses
      const questionResponses = Object.entries(responses).map(([questionId, answer]) => ({
        survey_response_id: surveyResponse.id,
        question_id: questionId,
        answer_text: typeof answer === "string" ? answer : null,
        answer_data: typeof answer === "object" ? answer : { value: answer },
      }))

      const { error: questionsError } = await supabase.from("question_responses").insert(questionResponses)

      if (questionsError) throw questionsError

      router.push(`/survey/${survey.id}/thank-you`)
    } catch (error) {
      console.error("Error submitting survey:", error)
      alert("There was an error submitting your response. Please try again.")
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-background to-muted">
      <div className="container mx-auto px-4 py-8 max-w-2xl">
        <div className="space-y-6">
          {/* Survey Header */}
          <Card className="shadow-lg border-0 bg-card/95 backdrop-blur">
            <CardHeader className="text-center">
              <CardTitle className="text-2xl font-bold text-primary">{survey.title}</CardTitle>
              {survey.description && <CardDescription className="text-base">{survey.description}</CardDescription>}
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                <div className="flex justify-between text-sm text-muted-foreground">
                  <span>
                    Question {currentQuestionIndex + 1} of {survey.questions.length}
                  </span>
                  <span>{Math.round(progress)}% complete</span>
                </div>
                <Progress value={progress} className="h-2" />
              </div>
            </CardContent>
          </Card>

          {/* Current Question */}
          <Card className="shadow-lg border-0 bg-card/95 backdrop-blur">
            <CardContent className="p-8">
              <QuestionRenderer
                question={currentQuestion}
                value={responses[currentQuestion.id]}
                onChange={(value) => updateResponse(currentQuestion.id, value)}
                error={errors[currentQuestion.id]}
              />
            </CardContent>
          </Card>

          {/* Navigation */}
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

            <Button onClick={goToNext} disabled={isSubmitting} className="flex items-center gap-2">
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
