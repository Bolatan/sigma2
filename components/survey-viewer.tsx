"use client"

import { QuestionViewer } from "@/components/question-viewer"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

export function SurveyViewer({ survey }: { survey: any }) {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="container mx-auto p-4 md:p-8">
        <Card className="max-w-3xl mx-auto">
          <CardHeader>
            <CardTitle className="text-3xl font-bold tracking-tight">{survey.title}</CardTitle>
            <CardDescription className="text-muted-foreground pt-2">{survey.description}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-8">
            {survey.questions.map((question: any, index: number) => (
              <QuestionViewer key={question.id} question={question} index={index} />
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}