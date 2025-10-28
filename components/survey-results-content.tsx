"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts"
import { Users, Clock, Target, Download } from "lucide-react"
import Image from "next/image"
import { Button } from "@/components/ui/button"

// This should be kept in sync with the processing logic in the parent component
const COLORS = ["#8884d8", "#82ca9d", "#ffc658", "#ff7300", "#00ff00", "#ff00ff"]

interface SurveyResultsContentProps {
  survey: {
    title: string
    status: string
    created_at: string
  }
  reportConfig?: {
    report_logo_left?: string
    report_logo_right?: string
  }
  totalResponses: number
  completedResponses: number
  completionRate: number
  questionResults: Array<{
    id: string
    question_text: string
    question_type: string
    order_index: number
    responses: number
    isQualitative: boolean
    individualResponses: string[]
    answerData: Array<{
      answer: string
      count: number
      percentage: string
    }>
  }>
}

export function SurveyResultsContent({
  survey,
  reportConfig,
  totalResponses,
  completedResponses,
  completionRate,
  questionResults,
}: SurveyResultsContentProps) {
  const leftLogo = reportConfig?.report_logo_left
  const rightLogo = reportConfig?.report_logo_right

  return (
    <div className="container mx-auto px-4 py-8 max-w-6xl" id="report-content">
       <header className="flex justify-between items-center mb-8">
        {leftLogo ? (
          <div className="relative h-16 w-48">
            <Image src={leftLogo} alt="Left Report Logo" layout="fill" objectFit="contain" />
          </div>
        ) : <div className="w-48" />}
        <div className="text-center">
            <h1 className="text-2xl font-bold">{survey.title}</h1>
            <p className="text-muted-foreground">Survey Results</p>
        </div>
        {rightLogo ? (
           <div className="relative h-16 w-48">
             <Image src={rightLogo} alt="Right Report Logo" layout="fill" objectFit="contain" />
           </div>
        ) : <div className="w-48" />}
      </header>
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
              <div className="text-2xl font-bold text-chart-3">{questionResults.length}</div>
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
          {questionResults.map((question, index) => {
            if (!question) return null

            return (
            <Card key={question.id} className="question-card">
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="space-y-2">
                    <CardTitle className="text-lg">
                      Q{question.order_index + 1}: {question.question_text}
                    </CardTitle>
                    <div className="flex gap-2">
                      <Badge variant="outline">{question.question_type.replace(/_/g, " ")}</Badge>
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
                            {question.question_type === "picture_upload" && response.startsWith("http") ? (
                              <img
                                src={response}
                                alt={`Response ${idx + 1}`}
                                className="max-w-full h-auto rounded-md"
                              />
                            ) : (question.question_type === "audio_recording" || question.question_type === "video_upload") && response.startsWith("http") ? (
                              <div className="flex items-center justify-between">
                                <p className="text-sm truncate">{question.question_type === "audio_recording" ? "Audio" : "Video"} response {idx + 1}</p>
                                <Button asChild variant="outline" size="sm">
                                  <a href={response} download target="_blank" rel="noopener noreferrer">
                                    <Download className="w-4 h-4 mr-2" />
                                    Download
                                  </a>
                                </Button>
                              </div>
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
            )
          })}
        </div>
      </div>
    </div>
  )
}