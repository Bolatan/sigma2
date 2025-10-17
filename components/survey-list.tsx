"use client"

import { useState, useEffect } from "react"
import { createClient } from "@/lib/supabase/client"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { MoreHorizontal, Edit, Trash2, BarChart3, Copy, UserPlus, Building, Play } from "lucide-react"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { AssignSurveyDialog } from "./assign-survey-dialog"
import { AssignToCompanyDialog } from "./assign-to-company-dialog"
import { DeleteSurveyDialog } from "./delete-survey-dialog"

interface Survey {
  survey_id: string
  title: string
  description: string
  status: "draft" | "active" | "paused" | "completed"
  created_at: string
  question_count: number
  response_count: number
  companies: { id: string; name: string }[]
}

interface SurveyListProps {
  isAdmin?: boolean
  agentId?: string
  role?: string | null
}

export function SurveyList({ isAdmin = false, agentId, role }: SurveyListProps) {
  const router = useRouter()
  const [surveys, setSurveys] = useState<Survey[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selectedSurvey, setSelectedSurvey] = useState<string | null>(null)
  const [deletingSurvey, setDeletingSurvey] = useState<Survey | null>(null)
  const [isAssignAgentDialogOpen, setIsAssignAgentDialogOpen] = useState(false)
  const [isAssignCompanyDialogOpen, setIsAssignCompanyDialogOpen] = useState(false)

  useEffect(() => {
    fetchSurveys()
  }, [agentId])

  const fetchSurveys = async () => {
    setLoading(true)
    setError(null)
    const supabase = createClient()
    
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      setError("You must be logged in to view surveys.")
      setLoading(false)
      return
    }

    try {
      let data, error

      if (agentId) {
        // Fetch surveys for a specific agent
        const response = await supabase.rpc("get_surveys_for_agent", {
          agent_id_param: agentId,
        })
        data = response.data
        error = response.error
      } else {
        // Fetch surveys for current user - NO PARAMETERS
        const response = await supabase.rpc("get_surveys_for_user")
        data = response.data
        error = response.error
      }

      if (error) {
        console.error("Error fetching surveys:", error)
        setError(`Failed to load surveys: ${error.message}`)
        setLoading(false)
        return
      }

      if (data) {
        setSurveys(data)
      } else {
        setSurveys([])
      }
    } catch (err: any) {
      console.error("Unexpected error:", err)
      setError("An unexpected error occurred while loading surveys.")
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

  if (error) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="text-center text-red-500">
            <p>{error}</p>
            <Button 
              onClick={fetchSurveys} 
              variant="outline" 
              className="mt-4"
            >
              Retry
            </Button>
          </div>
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
              <Button onClick={() => router.push("/surveys/create")}>
                Create Your First Survey
              </Button>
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
          <Card key={survey.survey_id}>
            <CardHeader>
              <div className="flex items-start justify-between">
                <div className="space-y-1">
                  <CardTitle className="text-lg">{survey.title}</CardTitle>
                  <CardDescription>
                    {survey.description || "No description"}
                  </CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  <Badge className={getStatusColor(survey.status)}>
                    {survey.status}
                  </Badge>
                  {role === 'agent' ? (
                    <Button asChild variant="outline" size="sm">
                      <Link href={`/survey/${survey.survey_id}`}>
                        <Play className="w-4 h-4 mr-2" />
                        Take Survey
                      </Link>
                    </Button>
                  ) : (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="sm">
                          <MoreHorizontal className="w-4 h-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem asChild>
                          <Link href={`/surveys/${survey.survey_id}/edit`}>
                            <Edit className="w-4 h-4 mr-2" />
                            Edit
                          </Link>
                        </DropdownMenuItem>
                        <DropdownMenuItem asChild>
                          <Link href={`/surveys/${survey.survey_id}/results`}>
                            <BarChart3 className="w-4 h-4 mr-2" />
                            Results
                          </Link>
                        </DropdownMenuItem>
                        {isAdmin && (
                          <>
                            <DropdownMenuItem asChild>
                              <Link href={`/survey/${survey.survey_id}`} target="_blank">
                                <Play className="w-4 h-4 mr-2" />
                                Take Survey
                              </Link>
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleAssignAgentClick(survey.survey_id)}>
                              <UserPlus className="w-4 h-4 mr-2" />
                              Assign to Agent
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleAssignCompanyClick(survey.survey_id)}>
                              <Building className="w-4 h-4 mr-2" />
                              Assign to Company
                            </DropdownMenuItem>
                          </>
                        )}
                        <DropdownMenuItem>
                          <Copy className="w-4 h-4 mr-2" />
                          Duplicate
                        </DropdownMenuItem>
                        {isAdmin && (
                          <DropdownMenuItem
                            className="text-destructive"
                            onClick={() => setDeletingSurvey(survey)}
                          >
                            <Trash2 className="w-4 h-4 mr-2" />
                            Delete
                          </DropdownMenuItem>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between text-sm text-muted-foreground">
                <div className="flex items-center gap-4">
                  <span>{survey.question_count || 0} questions</span>
                  <span>{survey.response_count || 0} responses</span>
                </div>
                <span>Created {new Date(survey.created_at).toLocaleDateString()}</span>
              </div>
              {survey.companies && survey.companies.length > 0 && (
                <div className="mt-2">
                  <span className="font-semibold">Assigned to: </span>
                  {survey.companies.map((company) => (
                    <Badge key={company.id} variant="secondary" className="mr-1">
                      {company.name}
                    </Badge>
                  ))}
                </div>
              )}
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
          surveyId={deletingSurvey.survey_id}
          surveyTitle={deletingSurvey.title}
          onSurveyDeleted={fetchSurveys}
        />
      )}
    </>
  )
}
