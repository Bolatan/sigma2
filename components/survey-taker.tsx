"use client";

import { useOfflineSurvey } from '@/hooks/use-offline-survey';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { ChevronLeft, ChevronRight, Loader2, Mic, StopCircle } from "lucide-react";
import { QuestionRenderer } from "@/components/question-renderer";
import { SyncStatus } from './sync-status';
import { Survey } from '@/lib/offline-db';

interface SurveyTakerProps {
  survey: Survey;
}

export function SurveyTaker({ survey }: SurveyTakerProps) {
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0)
  const [responses, setResponses] = useState<Record<string, any>>({})
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [uploading, setUploading] = useState<Record<string, boolean>>({})
  const [errors, setErrors] = useState<Record<string, string>>({})
  const router = useRouter()

  const currentQuestion = survey.questions[currentQuestionIndex]
  const isLastQuestion = currentQuestionIndex === survey.questions.length - 1
  const progress = ((currentQuestionIndex + 1) / survey.questions.length) * 100

  const updateResponse = async (questionId: string, value: any) => {
    const question = survey.questions.find((q) => q.id === questionId)
    if (!question) return

    // Handle file uploads
    if (
      (question.question_type === "picture_upload" ||
        question.question_type === "video_upload" ||
        question.question_type === "audio_recording") &&
      value instanceof File
    ) {
      setUploading((prev) => ({ ...prev, [questionId]: true }))
      setErrors((prev) => {
        const newErrors = { ...prev }
        delete newErrors[questionId]
        return newErrors
      })

      const formData = new FormData()
      formData.append("file", value)

      try {
        const result = await uploadFile(formData)
        if (result.success && result.url) {
          setResponses((prev) => ({
            ...prev,
            [questionId]: result.url,
          }))
        } else {
          throw new Error(result.error || "File upload failed")
        }
      } catch (error) {
        console.error("Upload error:", error)
        setErrors((prev) => ({
          ...prev,
          [questionId]: "File upload failed. Please try again.",
        }))
      } finally {
        setUploading((prev) => ({ ...prev, [questionId]: false }))
      }
    } else {
      // Handle other question types
      setResponses((prev) => ({
        ...prev,
        [questionId]: value,
      }))
    }

    // Clear error when user provides an answer for non-file inputs
    if (errors[questionId] && !(value instanceof File)) {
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

    try {
      const respondentData = {
        user_agent: navigator.userAgent,
        timestamp: new Date().toISOString(),
      }

      const result = await submitSurveyResponse(survey.id, responses, respondentData)

      if (!result.success) {
        throw new Error(result.error?.message || "Failed to submit survey")
      }

      // Redirect to a thank you page or survey results
      router.push(`/surveys/${survey.id}/thank-you`)
    } catch (error) {
      console.error("Error submitting survey:", error)
      alert("There was an error submitting your response. Please try again.")
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-background to-muted/50">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12 max-w-3xl">
        <div className="space-y-6">
          {/* Sync Status Indicator */}
          <SyncStatus />

          {/* Survey Header */}
          <Card className="shadow-lg border-0 bg-card/95 backdrop-blur-sm">
            <CardHeader className="text-center">
              <CardTitle className="text-2xl sm:text-3xl font-bold text-primary">{survey.title}</CardTitle>
              {survey.description && <CardDescription className="text-base sm:text-lg mt-2">{survey.description}</CardDescription>}
            </CardHeader>
            <CardContent className="px-4 sm:px-6 pb-6">
              <div className="space-y-2">
                <div className="flex justify-between text-sm text-muted-foreground">
                  <span>
                    Question {currentQuestionIndex + 1} of {totalQuestions}
                  </span>
                  <span>{Math.round(progress)}% complete</span>
                </div>
                <Progress value={progress} className="h-2" />
              </div>
            </CardContent>
          </Card>

          {/* Audio Recording Controls */}
          <Card className="shadow-lg border-0 bg-card/95 backdrop-blur">
            <CardContent className="p-4 sm:p-6 flex items-center justify-center gap-4">
              <Button
                onClick={isRecording ? stopRecording : startRecording}
                disabled={isSubmitting}
                variant={isRecording ? "destructive" : "outline"}
                className="flex items-center gap-2"
              >
                {isRecording ? <StopCircle className="w-5 h-5 animate-pulse" /> : <Mic className="w-5 h-5" />}
                <span>{isRecording ? "Stop Recording" : "Start Recording"}</span>
              </Button>
            </CardContent>
          </Card>

          {/* Current Question */}
          <Card className="shadow-lg border-0 bg-card/95 backdrop-blur-sm">
            <CardContent className="p-4 sm:p-6 md:p-8">
              {uploading[currentQuestion.id] ? (
                <div className="flex items-center justify-center p-8">
                  <Loader2 className="w-8 h-8 animate-spin text-primary" />
                  <span className="ml-4 text-muted-foreground">Uploading file...</span>
                </div>
              ) : (
                <QuestionRenderer
                  question={currentQuestion}
                  value={responses[currentQuestion.id]}
                  onChange={(value) => updateResponse(currentQuestion.id, value)}
                  error={errors[currentQuestion.id]}
                />
              )}
            </CardContent>
          </Card>

          {/* Navigation */}
          <div className="flex justify-between items-center">
            <Button
              variant="outline"
              onClick={goToPrevious}
              disabled={currentQuestionIndex === 0 || isSubmitting}
              className="flex items-center gap-2"
            >
              <ChevronLeft className="w-4 h-4" />
              Previous
            </Button>

            <Button
              onClick={goToNext}
              disabled={isSubmitting}
              className="flex items-center gap-2"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Submitting...
                </>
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
  );
}