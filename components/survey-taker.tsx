"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react"
import { useRouter } from "next/navigation"
import { QuestionRenderer } from "@/components/question-renderer"
import { uploadFile, submitSurveyResponse } from "@/app/surveys/actions"

interface Question {
  id: string
  question_text: string
  question_type: string
  options: string[]
  required: boolean
  settings: Record<string, any>
  order_index: number
  file_url?: string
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
  const [uploading, setUploading] = useState<Record<string, boolean>>({})
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [location, setLocation] = useState<{ latitude: number, longitude: number } | null>(null)
  const router = useRouter()
  const supabase = createClient()

  // Audio recording state
  const [isRecording, setIsRecording] = useState(false)
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null)
  const [isUploading, setIsUploading] = useState(false)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const audioChunksRef = useRef<Blob[]>([])

  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setLocation({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          })
        },
        (error) => {
          console.error("Error getting user location:", error)
          // Optionally, inform the user that location could not be fetched
        },
      )
    }
  }, [])

  const currentQuestion = survey.questions[currentQuestionIndex]
  const isLastQuestion = currentQuestionIndex === survey.questions.length - 1
  const progress = ((currentQuestionIndex + 1) / survey.questions.length) * 100

  const updateResponse = async (questionId: string, value: any) => {
    const question = survey.questions.find((q) => q.id === questionId)
    if (!question) return

    // Handle file uploads
    if ((question.question_type === "picture_upload" || question.question_type === "video_upload") && value instanceof File) {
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

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      mediaRecorderRef.current = new MediaRecorder(stream)
      audioChunksRef.current = []

      mediaRecorderRef.current.ondataavailable = (event) => {
        audioChunksRef.current.push(event.data)
      }

      mediaRecorderRef.current.onstop = () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' })
        setAudioBlob(audioBlob)
      }

      mediaRecorderRef.current.start()
      setIsRecording(true)
    } catch (error) {
      console.error("Error starting recording:", error)
      alert("Could not start recording. Please ensure you have given microphone permissions.")
    }
  }

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop()
      setIsRecording(false)
    }
  }

  const uploadAudio = async (responseId: string): Promise<string | null> => {
    if (!audioBlob) return null

    setIsUploading(true)
    const fileName = `survey-${survey.id}-response-${responseId}.webm`
    const { data, error } = await supabase.storage
      .from('audio-recordings')
      .upload(fileName, audioBlob, {
        cacheControl: '3600',
        upsert: true,
      })

    setIsUploading(false)

    if (error) {
      console.error('Error uploading audio:', error)
      return null
    }

    const { data: { publicUrl } } = supabase.storage.from('audio-recordings').getPublicUrl(data.path)
    return publicUrl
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
      const firstErrorIndex = survey.questions.findIndex((q) => newErrors[q.id])
      if (firstErrorIndex !== -1) {
        setCurrentQuestionIndex(firstErrorIndex)
      }
      return
    }

    setIsSubmitting(true)
    if (isRecording) {
      stopRecording()
    }

    try {
      const responseId = window.crypto.randomUUID()
      let audioUrl: string | null = null

      if (audioBlob) {
        audioUrl = await uploadAudio(responseId)
        if (!audioUrl) {
          // Optional: handle upload failure more gracefully
          alert("Failed to upload audio recording. The survey will be submitted without it.")
        }
      }

      const respondentData = {
        user_agent: navigator.userAgent,
        timestamp: new Date().toISOString(),
      }

      const response = await fetch(`/api/surveys/${survey.id}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          responses,
          respondentData,
          responseId,
          audio_recording_url: audioUrl,
        }),
      })

      if (!response.ok) {
        throw new Error('Failed to submit survey')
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
    <div className="min-h-screen bg-gradient-to-br from-background to-muted">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12 max-w-3xl">
        <div className="space-y-6">
          {/* Survey Header */}
          <Card className="shadow-lg border-0 bg-card/95 backdrop-blur">
            <CardHeader className="text-center">
              <CardTitle className="text-2xl sm:text-3xl font-bold text-primary">{survey.title}</CardTitle>
              {survey.description && <CardDescription className="text-base sm:text-lg">{survey.description}</CardDescription>}
            </CardHeader>
            <CardContent className="px-4 sm:px-6 pb-6">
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

          {/* Audio Recording Controls */}
          <Card className="shadow-lg border-0 bg-card/95 backdrop-blur">
            <CardContent className="p-4 sm:p-6 flex items-center justify-center gap-4">
              <Button
                onClick={isRecording ? stopRecording : startRecording}
                disabled={isSubmitting || isUploading}
                variant={isRecording ? "destructive" : "outline"}
                className="flex items-center gap-2"
              >
                {isRecording ? <StopCircle className="w-5 h-5 animate-pulse" /> : <Mic className="w-5 h-5" />}
                <span>{isRecording ? "Stop Recording" : "Start Recording"}</span>
              </Button>
              {isUploading && <span className="text-sm text-muted-foreground">Uploading audio...</span>}
            </CardContent>
          </Card>

          {/* Current Question */}
          <Card className="shadow-lg border-0 bg-card/95 backdrop-blur">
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
