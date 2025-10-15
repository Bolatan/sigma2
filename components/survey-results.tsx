"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts"
import { Download, Share2, ArrowLeft, Users, Clock, Target, MoreVertical } from "lucide-react"
import Link from "next/link"
import { useState } from "react"
import { useUserRole } from "@/hooks/use-user-role"
import { useReportExport } from "@/hooks/use-report-export"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { ShareSurveyDialog } from "./share-survey-dialog"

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
    }>
    survey_responses: Array<{
      id: string
      started_at: string
      completed_at: string
      question_responses: Array<{
        question_id: string
        answer_text: string | null
        answer_data: any
        file_url: string | null
      }>
    }>
  }
}

const COLORS = ["#8884d8", "#82ca9d", "#ffc658", "#ff7300", "#00ff00", "#ff00ff"]

export function SurveyResults({ survey }: SurveyResultsProps) {
  const [isShareDialogOpen, setIsShareDialogOpen] = useState(false)
  const { role } = useUserRole()
  const { exportReport, isExporting } = useReportExport()

  const totalResponses = survey.survey_responses.length
  const completedResponses = survey.survey_responses.filter((r) => r.completed_at).length
  const completionRate = totalResponses > 0 ? (completedResponses / totalResponses) * 100 : 0

  const handleExport = (format: "pdf" | "pptx" | "excel") => {
    // For now, we'll export all sections. This can be customized later.
    const allSections = [
      "study_overview",
      "respondent_profile",
      "brand_awareness_perception",
      "brand_usage_purchase_behavior",
      "customer_satisfaction_loyalty",
      "challenges_improvement_opportunities",
      "outlet_dynamics",
      "product_stocking_restocking",
      "supply_methods_barriers",
      "trade_margins_pricing",
      "trade_customer_lifecycle_support",
      "drivers_of_purchase",
      "marketing_channels_awareness",
      "executive_summary",
      "recommendations",
    ]
    exportReport({ surveyId: survey.id, sections: allSections, format, editableContent: {} })
  }

  const dashboardUrl = role === "admin" ? "/admin" : role === "agent" ? "/agent" : "/client"

  // Process question results
  const questionResults = survey.questions.map((question) => {
    const responses = survey.survey_responses.flatMap((response) =>
      response.question_responses.filter((qr) => qr.question_id === question.id)
    );

    const isQualitative = [
      'text_short',
      'text_long',
      'email',
      'picture_upload',
      'video_upload',
      'audio_recording'
    ].includes(question.question_type);

    if (isQualitative) {
      const individualResponses = responses
        .map(response => response.file_url || response.answer_text)
        .filter((res): res is string => !!res);

      return {
        ...question,
        responses: responses.length,
        isQualitative: true,
        individualResponses,
        answerData: [],
      };
    } else {
      // Quantitative processing
      const answerCounts = responses.reduce((acc: Record<string, number>, response) => {
        if (question.question_type === 'multiple_choice') {
          // For multiple choice, answer_data is an array of selected options
          if (Array.isArray(response.answer_data)) {
            response.answer_data.forEach(answer => {
              if (answer) {
                acc[answer] = (acc[answer] || 0) + 1;
              }
            });
          }
        } else {
          // For other quantitative types, use answer_text or stringify answer_data
          const answer = response.answer_text || JSON.stringify(response.answer_data);
          if (answer) {
              acc[answer] = (acc[answer] || 0) + 1;
          }
        }
        return acc;
      }, {});

      const totalQuestionResponses = responses.length;
      // For multiple choice, the percentage is based on the number of people who answered the question.
      // The sum of percentages can exceed 100%.
      const denominator = totalQuestionResponses;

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
        individualResponses: [], // Ensure individualResponses exists for type consistency
      };
    }
  });

  return (
    <div className="min-h-screen bg-background">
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

              <Button variant="outline" onClick={() => setIsShareDialogOpen(true)} disabled={!survey.team_id}>
                <Share2 className="w-4 h-4 mr-2" />
                Share Report
              </Button>
            </div>
          </div>
        </div>
      </div>

      <ShareSurveyDialog
        survey={survey}
        isOpen={isShareDialogOpen}
        onOpenChange={setIsShareDialogOpen}
      />

      <div className="container mx-a
uto px-4 py-8 max-w-6xl">
        <div className="space-y-8">
          {/* Overview Stats */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            <Card className="border-l-4 border-l-primary">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Responses</CardTitle>
                <Users className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-primary">{totalResponses}</div>
                <p className="text-xs text-muted-foreground">Survey participants</p>
              </CardContent>
            </Card>

            <Card className="border-l-4 border-l-chart-2">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Completion Rate</CardTitle>
                <Target className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-chart-2">{Math.round(completionRate)}%</div>
                <p className="text-xs text-muted-foreground">Completed surveys</p>
              </CardContent>
            </Card>

            <Card className="border-l-4 border-l-chart-3">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Questions</CardTitle>
                <Clock className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-chart-3">{survey.questions.length}</div>
                <p className="text-xs text-muted-foreground">Total questions</p>
              </CardContent>
            </Card>

            <Card className="border-l-4 border-l-chart-4">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Status</CardTitle>
                <Badge className="capitalize">{survey.status}</Badge>
              </CardHeader>
              <CardContent>
                <div className="text-sm text-muted-foreground">
                  Created {new Date(survey.created_at).toLocaleDateString()}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Completion Progress */}
          <Card>
            <CardHeader>
              <CardTitle>Response Progress</CardTitle>
              <CardDescription>Survey completion overview</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex justify-between text-sm">
                  <span>Completion Rate</span>
                  <span className="font-medium">{Math.round(completionRate)}%</span>
                </div>
                <Progress value={completionRate} className="h-3" />
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="text-muted-foreground">Completed: </span>
                    <span className="font-medium">{completedResponses}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Started: </span>
                    <span className="font-medium">{totalResponses}</span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Question Results */}
          <div className="space-y-6">
            <h2 className="text-xl font-semibold">Question Analysis</h2>
            {questionResults.map((question, index) => (
              <Card key={question.id}>
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div className="space-y-2">
                      <CardTitle className="text-lg">
                        Q{question.order_index + 1}: {question.question_text}
                      </CardTitle>
                      <div className="flex gap-2">
                        <Badge variant="outline">{question.question_type.replace("_", " ")}</Badge>
                        <Badge variant="secondary">{question.responses} responses</Badge>
                      </div>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  {question.responses > 0 ? (
                    question.isQualitative ? (
                      <div>
                        <h4 className="font-medium mb-4">Individual Responses</h4>
                        <div className="space-y-3 max-h-96 overflow-y-auto">
                          {question.individualResponses.map((response, idx) => (
                            <div key={idx} className="p-3 bg-muted/50 rounded-lg">
                              {response.startsWith("http") ? (
                                <img
                                  src={response}
                                  alt={`Response ${idx + 1}`}
                                  className="max-w-full h-auto rounded-md"
                                />
                              ) : (
                                <p className="text-sm">{response}</p>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        <div>
                          <h4 className="font-medium mb-4">Response Distribution</h4>
                          <ResponsiveContainer width="100%" height={250}>
                            <BarChart data={question.answerData}>
                              <CartesianGrid strokeDasharray="3 3" />
                              <XAxis dataKey="answer" tick={{ fontSize: 12 }} />
                              <YAxis />
                              <Tooltip />
                              <Bar dataKey="count" fill={COLORS[index % COLORS.length]} />
                            </BarChart>
                          </ResponsiveContainer>
                        </div>

                        <div>
                          <h4 className="font-medium mb-4">Response Breakdown</h4>
                          <div className="space-y-3 max-h-60 overflow-y-auto">
                            {question.answerData.map((item, idx) => (
                              <div key={idx} className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                                <span className="text-sm truncate" title={item.answer}>{item.answer}</span>
                                <div className="flex items-center gap-2 flex-shrink-0">
                                  <span className="text-sm font-medium">{item.count}</span>
                                  <Badge variant="outline">{item.percentage}%</Badge>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    )
                  ) : (
                    <div className="text-center py-8 text-muted-foreground">No responses for this question yet</div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
