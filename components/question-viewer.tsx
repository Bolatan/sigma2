"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"

export function QuestionViewer({ question, index }: { question: any; index: number }) {
  if (!question) {
    return null
  }

  const renderQuestionType = () => {
    switch (question.question_type) {
      case "multiple_choice":
        return (
          <div className="space-y-2">
            {question.options.map((option: any, i: number) => (
              <div key={i} className="flex items-center space-x-2">
                <div className="w-4 h-4 border border-muted-foreground" />
                <Label>{option.value}</Label>
              </div>
            ))}
          </div>
        )
      case "single_choice":
      case "radio":
        return (
          <div className="space-y-2">
            {question.options.map((option: any, i: number) => (
              <div key={i} className="flex items-center space-x-2">
                <div className="w-4 h-4 rounded-full border border-muted-foreground" />
                <Label>{option.value}</Label>
              </div>
            ))}
          </div>
        )
      case "yes_no":
        return (
          <div className="space-y-2">
            {[{ value: "Yes" }, { value: "No" }].map((option: any, i: number) => (
              <div key={i} className="flex items-center space-x-2">
                <div className="w-4 h-4 rounded-full border border-muted-foreground" />
                <Label>{option.value}</Label>
              </div>
            ))}
          </div>
        )
      case "free_text":
        return <div className="w-full h-24 border border-muted-foreground rounded-md" />
      case "rating_scale":
        return (
          <div className="flex items-center space-x-2">
            {[...Array(question.settings?.scale || 5)].map((_, i) => (
              <div key={i} className="w-8 h-8 rounded-full border border-muted-foreground" />
            ))}
          </div>
        )
      case "nps":
        return (
          <div className="flex items-center space-x-2">
            {[...Array(11)].map((_, i) => (
              <div key={i} className="w-8 h-8 rounded-full border border-muted-foreground" />
            ))}
          </div>
        )
      case "picture_upload":
        return <div className="w-full h-24 border border-muted-foreground rounded-md flex items-center justify-center">Picture Upload</div>
      case "audio_recording":
        return <div className="w-full h-24 border border-muted-foreground rounded-md flex items-center justify-center">Audio Recording</div>
      case "dropdown":
        return (
          <div className="space-y-2">
            {question.options.map((option: any, i: number) => (
              <div key={i}>
                <Label>- {option.value}</Label>
              </div>
            ))}
          </div>
        )
      default:
        return null
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          {index + 1}. {question.question_text}
          {question.required && <span className="text-destructive ml-2">*</span>}
        </CardTitle>
        {question.description && <CardDescription>{question.description}</CardDescription>}
      </CardHeader>
      <CardContent>{renderQuestionType()}</CardContent>
    </Card>
  )
}