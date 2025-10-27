"use client"

import { useState } from "react"
import Link from "next/link"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Button } from "@/components/ui/button"
import { Download, Share2, ArrowLeft } from "lucide-react"
import { useUserRole } from "@/hooks/use-user-role"
import { useReportExport } from "@/hooks/use-report-export"
import { ShareSurveyDialog } from "./share-survey-dialog"
import { SurveyResultsContent } from "./survey-results-content" // Import the new component

// Keep the original props definition
interface SurveyResultsProps {
  survey: {
    id: string
    title: string
    description: string
    status: string
    created_at: string
    team_id: string | null
    questions: Array<{
      id: string
      question_text: string
      question_type: string
      options: string[]
      order_index: number
      question_responses: Array<{
        question_id: string
        answer_text: string | null
        answer_data: any
        file_url: string | null
      }>
    }>
    survey_responses: Array<{
      id: string
      started_at: string
      completed_at: string
    }>
  }
}

export function SurveyResults({ survey }: SurveyResultsProps) {
  const [isShareDialogOpen, setIsShareDialogOpen] = useState(false)
  const { role } = useUserRole()
  const { exportReport, isExporting } = useReportExport()

  const totalResponses = survey.survey_responses.length
  const completedResponses = survey.survey_responses.filter((r) => r.completed_at).length
  const completionRate = totalResponses > 0 ? (completedResponses / totalResponses) * 100 : 0

  const handleExport = (format: "pdf" | "pptx" | "excel") => {
    // This logic remains for now, but will be updated later
    const allSections = [
      "study_overview",
      "question_analysis",
    ]
    exportReport({ surveyId: survey.id, sections: allSections, format, editableContent: {} })
  }

  const dashboardUrl = role === "admin" ? "/admin" : role === "agent" ? "/agent" : "/client/dashboard"

  // This data processing logic is kept from the original component
  const questionResults = survey.questions
    .map((question) => {
      const responses = question.question_responses || []
      const isQualitative = [
        "text_short",
        "text_long",
        "email",
        "picture_upload",
        "video_upload",
        "audio_recording",
      ].includes(question.question_type)

      if (isQualitative) {
        const individualResponses = responses
          .map((response) => response.file_url || response.answer_text)
          .filter((res): res is string => !!res)
        return {
          ...question,
          responses: responses.length,
          isQualitative: true,
          individualResponses,
          answerData: [],
        }
      } else {
        const answerCounts = responses.reduce((acc: Record<string, number>, response) => {
          if (question.question_type === "multiple_choice") {
            if (Array.isArray(response.answer_data)) {
              response.answer_data.forEach((answer) => {
                if (answer) {
                  acc[answer] = (acc[answer] || 0) + 1
                }
              })
            }
          } else {
            const answer = response.answer_text || JSON.stringify(response.answer_data)
            if (answer) {
              acc[answer] = (acc[answer] || 0) + 1
            }
          }
          return acc
        }, {})

        const totalQuestionResponses = responses.length
        const denominator = totalQuestionResponses

        return {
          ...question,
          responses: totalQuestionResponses,
          isQualitative: false,
          answerData: Object.entries(answerCounts)
            .map(([answer, count]) => ({
              answer,
              count,
              percentage: denominator > 0 ? ((count / denominator) * 100).toFixed(1) : "0.0",
            }))
            .sort((a, b) => b.count - a.count),
          individualResponses: [],
        }
      }
    })
    .sort((a, b) => a.order_index - b.order_index);

  return (
    <div className="min-h-screen bg-background">
      {/* Header section remains in the main component */}
      <div className="border-b bg-card">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Button variant="ghost" size="sm" asChild>
                <Link href={dashboardUrl}>
                  <ArrowLeft className="w-4 h-4 mr-2" />
                  Back to Dashboard
                </Link>
              </Button>
              <div>
                <h1 className="text-2xl font-bold text-foreground">{survey.title}</h1>
                <p className="text-muted-foreground">Survey Results & Analytics</p>
              </div>
            </div>
            <div className="flex gap-2">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" disabled={isExporting}>
                    <Download className="w-4 h-4 mr-2" />
                    {isExporting ? "Exporting..." : "Export Results"}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={() => handleExport("pdf")}>
                    Export as PDF
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => handleExport("pptx")}>
                    Export as PPTX
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => handleExport("excel")}>
                    Export as Excel
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>

              <button
                onClick={() => setIsShareDialogOpen(true)}
                className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-all bg-primary text-primary-foreground shadow-xs hover:bg-primary/90 h-9 px-4 py-2"
                style={{ opacity: 1, pointerEvents: 'auto' }}
              >
                <Share2 className="w-4 h-4 mr-2" />
                Share Report
              </button>
            </div>
          </div>
        </div>
      </div>

      <ShareSurveyDialog
        survey={survey}
        isOpen={isShareDialogOpen}
        onOpenChange={setIsShareDialogOpen}
      />

      {/* Render the new content component */}
      <SurveyResultsContent
        survey={survey}
        totalResponses={totalResponses}
        completedResponses={completedResponses}
        completionRate={completionRate}
        questionResults={questionResults}
      />
    </div>
  )
}