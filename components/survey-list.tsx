"use client"

import { useState, useEffect } from "react"
import { createClient } from "@/lib/supabase/client"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { MoreHorizontal, Edit, Trash2, BarChart3, Copy, UserPlus, Building, Play, Download } from "lucide-react"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { AssignSurveyDialog } from "./assign-survey-dialog"
import { AssignToCompanyDialog } from "./assign-to-company-dialog"
import { DeleteSurveyDialog } from "./delete-survey-dialog"
import { generateExcelReport } from "@/app/admin/reports/actions"


interface Survey {
  id: string
  title: string
  description: string
  status: "draft" | "active" | "paused" | "completed"
  created_at: string
  questions: { count: number }[]
  survey_responses: { count: number }[]
}

interface SurveyListProps {
  isAdmin?: boolean
}

export function SurveyList({ isAdmin = false }: SurveyListProps) {
  const router = useRouter()
  const [surveys, setSurveys] = useState<Survey[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedSurvey, setSelectedSurvey] = useState<string | null>(null)
  const [deletingSurvey, setDeletingSurvey] = useState<Survey | null>(null)
  const [isAssignAgentDialogOpen, setIsAssignAgentDialogOpen] = useState(false)
  const [isAssignCompanyDialogOpen, setIsAssignCompanyDialogOpen] = useState(false)
  const [isDownloading, setIsDownloading] = useState(false)


  useEffect(() => {
    fetchSurveys()
  }, [])

  const fetchSurveys = async () => {
    const supabase = createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      setLoading(false)
      return
    }

    const { data, error } = await supabase.rpc("get_surveys_for_user", {
      user_id_param: user.id,
    })

    if (!error && data) {
      const formattedSurveys = data.map(s => ({
        ...s,
        questions: [{ count: s.question_count }],
        survey_responses: [{ count: s.response_count }]
      }))
      setSurveys(formattedSurveys as any)
    }
    setLoading(false)
  }

  const handleAssignAgentClick = (surveyId: string) => {
    setSelectedSurvey(surveyId)
    setIsAssignAgentDialogOpen(true)
  }

  const handleAssignCompanyClick = (surveyId: string) => {
    setSelectedSurvey(surveyId)
    setIsAssignCompanyDialogOpen(true)
  }

  const handleDownloadReport = async (surveyId: string) => {
    setIsDownloading(true)
    try {
      const result = await generateExcelReport(surveyId)
      if (result.error) {
        throw new Error(result.error)
      }
      if (result.data) {
        const { fileName, fileContent } = result.data
        const byteCharacters = atob(fileContent)
        const byteNumbers = new Array(byteCharacters.length)
        for (let i = 0; i < byteCharacters.length; i++) {
          byteNumbers[i] = byteCharacters.charCodeAt(i)
        }
        const byteArray = new Uint8Array(byteNumbers)
        const blob = new Blob([byteArray], {
          type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        })
        const link = document.createElement("a")
        link.href = URL.createObjectURL(blob)
        link.download = fileName
        document.body.appendChild(link)
        link.click()
        document.body.removeChild(link)
      }
    } catch (error) {
      console.error("Failed to download report:", error)
      alert("Failed to download report. Please check the console for details.")
    } finally {
      setIsDownloading(false)
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case "active":
        return "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300"
      case "draft":
        return "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-300"
      case "paused":
        return "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300"
      case "completed":
        return "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300"
      default:
        return "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-300"
    }
  }

  if (loading) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="text-center text-muted-foreground">Loading surveys...</div>
        </CardContent>
      </Card>
    )
  }

  if (surveys.length === 0) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="text-center space-y-4">
            <div className="text-muted-foreground">No surveys found</div>
            {isAdmin && (
              <Button onClick={() => router.push("/surveys/create")}>Create Your First Survey</Button>
            )}
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <>
      <div className="space-y-4">
        {surveys.map((survey) => (
          <Card key={survey.id}>
            <CardHeader>
              <div className="flex items-start justify-between">
                <div className="space-y-1">
                  <CardTitle className="text-lg">{survey.title}</CardTitle>
                  <CardDescription>{survey.description || "No description"}</CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  <Badge className={getStatusColor(survey.status)}>{survey.status}</Badge>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="sm">
                        <MoreHorizontal className="w-4 h-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem asChild>
                        <Link href={`/surveys/${survey.id}/edit`}>
                          <Edit className="w-4 h-4 mr-2" />
                          Edit
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem asChild>
                        <Link href={`/surveys/${survey.id}/results`}>
                          <BarChart3 className="w-4 h-4 mr-2" />
                          Results
                        </Link>
                      </DropdownMenuItem>
                      {isAdmin && (
                        <>
                          <DropdownMenuItem asChild>
                            <Link href={`/survey/${survey.id}`} target="_blank">
                              <Play className="w-4 h-4 mr-2" />
                              Take Survey
                            </Link>
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleAssignAgentClick(survey.id)}>
                            <UserPlus className="w-4 h-4 mr-2" />
                            Assign to Agent
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleAssignCompanyClick(survey.id)}>
                            <Building className="w-4 h-4 mr-2" />
                            Assign to Company
                          </DropdownMenuItem>
                           <DropdownMenuItem
                            onClick={() => handleDownloadReport(survey.id)}
                            disabled={isDownloading}
                          >
                            <Download className="w-4 h-4 mr-2" />
                            {isDownloading ? "Downloading..." : "Download Report"}
                          </DropdownMenuItem>
                        </>
                      )}
                      <DropdownMenuItem>
                        <Copy className="w-4 h-4 mr-2" />
                        Duplicate
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        className="text-destructive"
                        onClick={() => setDeletingSurvey(survey)}
                      >
                        <Trash2 className="w-4 h-4 mr-2" />
                        Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>

              </div>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between text-sm text-muted-foreground">
                <div className="flex items-center gap-4">
                  <span>{survey.questions[0]?.count || 0} questions</span>
                  <span>{survey.survey_responses[0]?.count || 0} responses</span>
                </div>
                <span>Created {new Date(survey.created_at).toLocaleDateString()}</span>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
      {selectedSurvey && (
        <>
          <AssignSurveyDialog
            surveyId={selectedSurvey}
            isOpen={isAssignAgentDialogOpen}
            onOpenChange={setIsAssignAgentDialogOpen}
            onSurveyAssigned={fetchSurveys}
          />
          <AssignToCompanyDialog
            surveyId={selectedSurvey}
            isOpen={isAssignCompanyDialogOpen}
            onOpenChange={setIsAssignCompanyDialogOpen}
            onSurveyAssigned={fetchSurveys}
          />
        </>
      )}
      {deletingSurvey && (
        <DeleteSurveyDialog
          isOpen={!!deletingSurvey}
          onOpenChange={(isOpen) => !isOpen && setDeletingSurvey(null)}
          surveyId={deletingSurvey.id}
          surveyTitle={deletingSurvey.title}
          onSurveyDeleted={fetchSurveys}
        />
      )}
    </>

  )
}
