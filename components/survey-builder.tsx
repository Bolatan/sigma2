"use client"

import { useState, useEffect } from "react"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Badge } from "@/components/ui/badge"
import { Plus, Trash2, GripVertical, Save, Eye, ArrowLeft } from "lucide-react"
import { useRouter } from "next/navigation"
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd"
import { updateQuestion as updateQuestionAction } from "@/app/surveys/actions"

// Keep the existing Question interface
interface Question {
  id: any // Can be number (from DB) or string (newly created)
  question_text: string
  question_type: string
  options: string[]
  required: boolean
  settings: Record<string, any>
}

// Add props for the component
interface SurveyBuilderProps {
  initialData?: {
    id: string
    title: string
    description: string
    status: string
    project_id: string | null
    team_id: string | null
    questions: any[] // From DB, so might have slightly different structure
  }
}

const questionTypes = [
  { value: "multiple_choice", label: "Multiple Choice" },
  { value: "single_choice", label: "Single Choice" },
  { value: "text_short", label: "Short Text" },
  { value: "text_long", label: "Long Text" },
  { value: "rating_scale", label: "Rating Scale" },
  { value: "yes_no", label: "Yes/No" },
  { value: "email", label: "Email" },
  { value: "number", label: "Number" },
  { value: "date", label: "Date" },
]

export function SurveyBuilder({ initialData }: SurveyBuilderProps) {
  const isEditMode = !!initialData
  const [survey, setSurvey] = useState({
    title: "",
    description: "",
  })
  const [questions, setQuestions] = useState<Question[]>([])
  const [saving, setSaving] = useState(false)
  const [savingQuestionId, setSavingQuestionId] = useState<string | null>(null)
  const router = useRouter()
  const [projects, setProjects] = useState<{ id: string; name: string }[]>([])
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null)
  const [userRole, setUserRole] = useState<string | null>(null)
  const [teams, setTeams] = useState<{ id: string; name: string }[]>([])
  const [selectedTeamId, setSelectedTeamId] = useState<string | null>(null)

  useEffect(() => {
    const supabase = createClient()

    const fetchData = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (user) {
        // Fetch user role
        const { data: profile, error: roleError } = await supabase.from("profiles").select("role").eq("id", user.id).single()
        if (roleError) console.error("Error fetching user role:", roleError)
        else if (profile) setUserRole(profile.role)

        // Fetch projects
        const { data: projects, error: projectsError } = await supabase.from("projects").select("id, name")
        if (projectsError) console.error("Error fetching projects:", projectsError)
        else if (projects) setProjects(projects)

        // Fetch teams
        const { data: teams, error: teamsError } = await supabase
          .from("teams")
          .select("id, name")
        if (teamsError) console.error("Error fetching teams:", teamsError)
        else if (teams) setTeams(teams)
      }
    }

    fetchData()
  }, [])

  useEffect(() => {
    // If in edit mode, populate the form with initial data
    if (initialData) {
      setSurvey({
        title: initialData.title,
        description: initialData.description,
      })
      // Ensure question IDs are strings for the dnd library
      setQuestions(initialData.questions.map((q) => ({ ...q, id: q.id.toString() })))
      setSelectedProjectId(initialData.project_id)
      setSelectedTeamId(initialData.team_id)
    }
  }, [initialData])

  const addQuestion = () => {
    const newQuestion: Question = {
      id: `q_${Date.now()}`,
      question_text: "",
      question_type: "single_choice",
      options: ["Option 1", "Option 2"],
      required: false,
      settings: {},
    }
    setQuestions([...questions, newQuestion])
  }

  const updateQuestion = (id: string, updates: Partial<Question>) => {
    setQuestions(questions.map((q) => (q.id.toString() === id ? { ...q, ...updates } : q)))
  }

  const deleteQuestion = (id: string) => {
    setQuestions(questions.filter((q) => q.id.toString() !== id))
  }

  const addOption = (questionId: string) => {
    const question = questions.find((q) => q.id.toString() === questionId)
    if (question) {
      const newOptions = [...question.options, `Option ${question.options.length + 1}`]
      updateQuestion(questionId, { options: newOptions })
    }
  }

  const updateOption = (questionId: string, optionIndex: number, value: string) => {
    const question = questions.find((q) => q.id.toString() === questionId)
    if (question) {
      const newOptions = [...question.options]
      newOptions[optionIndex] = value
      updateQuestion(questionId, { options: newOptions })
    }
  }

  const removeOption = (questionId: string, optionIndex: number) => {
    const question = questions.find((q) => q.id.toString() === questionId)
    if (question && question.options.length > 2) {
      const newOptions = question.options.filter((_, index) => index !== optionIndex)
      updateQuestion(questionId, { options: newOptions })
    }
  }

  const onDragEnd = (result: any) => {
    if (!result.destination) return

    const items = Array.from(questions)
    const [reorderedItem] = items.splice(result.source.index, 1)
    items.splice(result.destination.index, 0, reorderedItem)

    setQuestions(items)
  }

  const saveQuestion = async (questionId: string) => {
    const questionToSave = questions.find((q) => q.id.toString() === questionId)
    if (!questionToSave || !initialData?.id) {
      alert("Could not find the question or survey to save.")
      return
    }

    setSavingQuestionId(questionId)

    try {
      const questionPayload = {
        ...questionToSave,
        survey_id: initialData.id,
        order_index: questions.findIndex((q) => q.id.toString() === questionId),
      }

      // @ts-ignore
      const result = await updateQuestionAction(questionPayload)

      if (result.success && result.data) {
        setQuestions((prevQuestions) =>
          prevQuestions.map((q) => (q.id.toString() === questionId ? { ...result.data, id: result.data.id.toString() } : q))
        )
      } else {
        alert(result.message || "An unknown error occurred.")
      }
    } catch (error) {
      console.error("Failed to save question:", error)
      alert("An unexpected error occurred while saving.")
    } finally {
      setSavingQuestionId(null)
    }
  }

  const saveSurvey = async (status: "draft" | "active" = "draft") => {
    if (!survey.title.trim()) {
      alert("Please enter a survey title")
      return
    }

    setSaving(true)
    const supabase = createClient()

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) throw new Error("User not authenticated")

      let surveyId: string

      if (isEditMode && initialData) {
        // Update existing survey metadata only
        const { data: updatedSurveyData, error: surveyUpdateError } = await supabase
          .from("surveys")
          .update({
            title: survey.title,
            description: survey.description,
            status,
            project_id: selectedProjectId,
            team_id: selectedTeamId,
          })
          .eq("id", initialData.id)
          .select()
          .single()

        if (surveyUpdateError) throw surveyUpdateError
        surveyId = updatedSurveyData.id
      } else {
        // Create new survey
        const { data: newSurveyData, error: surveyInsertError } = await supabase
          .from("surveys")
          .insert({
            title: survey.title,
            description: survey.description,
            status,
            project_id: selectedProjectId,
            team_id: selectedTeamId,
            agent_id: user.id,
            created_by: user.id,
          })
          .select()
          .single()

        if (surveyInsertError) throw surveyInsertError
        surveyId = newSurveyData.id

        // When creating a new survey, also save the questions that have been added so far.
        if (questions.length > 0) {
          const questionsToInsert = questions.map((q, index) => ({
            survey_id: surveyId,
            question_text: q.question_text,
            question_type: q.question_type,
            options: q.options,
            required: q.required,
            settings: q.settings,
            order_index: index,
          }))

          const { error: questionsError } = await supabase.from("questions").insert(questionsToInsert)
          if (questionsError) throw questionsError
        }
      }

      // Redirect to the edit page. router.refresh() is important to refetch server-side props.
      if (userRole === "admin" && status === "active") {
        router.push("/admin")
        router.refresh()
      } else if (!isEditMode) {
        router.push(`/surveys/${surveyId}/edit`)
        router.refresh()
      } else {
        router.refresh()
        alert("Survey details saved!")
      }
    } catch (error) {
      console.error("Error saving survey:", error)
      alert("Error saving survey. Please try again.")
    } finally {
      setSaving(false)
    }
  }

  const needsOptions = (type: string) => {
    return ["multiple_choice", "single_choice"].includes(type)
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="border-b bg-card">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Button variant="ghost" size="icon" onClick={() => router.back()}>
                <ArrowLeft className="w-6 h-6" />
              </Button>
              <div>
                <h1 className="text-2xl font-bold text-foreground">{isEditMode ? "Survey Editor" : "Survey Builder"}</h1>
                <p className="text-muted-foreground">
                  {isEditMode ? "Edit and manage your existing survey" : "Create and customize your survey"}
                </p>
              </div>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => saveSurvey("draft")} disabled={saving}>
                <Save className="w-4 h-4 mr-2" />
                Save Draft
              </Button>
              <Button onClick={() => saveSurvey("active")} disabled={saving}>
                <Eye className="w-4 h-4 mr-2" />
                Publish
              </Button>
            </div>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-8 max-w-4xl">
        <div className="space-y-8">
          {/* Survey Details */}
          <Card>
            <CardHeader>
              <CardTitle>Survey Details</CardTitle>
              <CardDescription>Basic information about your survey</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="title">Survey Title *</Label>
                <Input
                  id="title"
                  placeholder="Enter survey title"
                  value={survey.title}
                  onChange={(e) => setSurvey({ ...survey, title: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  placeholder="Describe your survey (optional)"
                  value={survey.description}
                  onChange={(e) => setSurvey({ ...survey, description: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="project">Project</Label>
                <Select
                  value={selectedProjectId || "no-project"}
                  onValueChange={(value) => setSelectedProjectId(value === "no-project" ? null : value)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select a project (optional)" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="no-project">No Project</SelectItem>
                    {projects.map((project) => (
                      <SelectItem key={project.id} value={project.id}>
                        {project.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="team">Team</Label>
                <Select
                  value={selectedTeamId || "no-team"}
                  onValueChange={(value) => setSelectedTeamId(value === "no-team" ? null : value)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select a team (optional)" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="no-team">No Team (Personal)</SelectItem>
                    {teams.map((team) => (
                      <SelectItem key={team.id} value={team.id}>
                        {team.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>

          {/* Questions */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Questions</CardTitle>
                  <CardDescription>Add and organize your survey questions</CardDescription>
                </div>
                <Button onClick={addQuestion}>
                  <Plus className="w-4 h-4 mr-2" />
                  Add Question
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {questions.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <p>No questions added yet</p>
                  <Button onClick={addQuestion} className="mt-4">
                    <Plus className="w-4 h-4 mr-2" />
                    Add Your First Question
                  </Button>
                </div>
              ) : (
                <DragDropContext onDragEnd={onDragEnd}>
                  <Droppable droppableId="questions">
                    {(provided) => (
                      <div {...provided.droppableProps} ref={provided.innerRef} className="space-y-4">
                        {questions.map((question, index) => (
                          <Draggable key={question.id} draggableId={question.id.toString()} index={index}>
                            {(provided) => (
                              <div
                                ref={provided.innerRef}
                                {...provided.draggableProps}
                                className="border rounded-lg p-4 bg-card space-y-4"
                              >
                                <div className="flex items-start gap-4">
                                  <div {...provided.dragHandleProps} className="mt-2">
                                    <GripVertical className="w-4 h-4 text-muted-foreground" />
                                  </div>
                                  <div className="flex-1 space-y-4">
                                    <div className="flex items-center justify-between">
                                      <Badge variant="outline">Question {index + 1}</Badge>
                                      <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => deleteQuestion(question.id.toString())}
                                      >
                                        <Trash2 className="w-4 h-4" />
                                      </Button>
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                      <div className="space-y-2">
                                        <Label>Question Text *</Label>
                                        <Textarea
                                          placeholder="Enter your question"
                                          value={question.question_text}
                                          onChange={(e) =>
                                            updateQuestion(question.id.toString(), {
                                              question_text: e.target.value,
                                            })
                                          }
                                        />
                                      </div>
                                      <div className="space-y-2">
                                        <Label>Question Type</Label>
                                        <Select
                                          value={question.question_type}
                                          onValueChange={(value) =>
                                            updateQuestion(question.id.toString(), { question_type: value })
                                          }
                                        >
                                          <SelectTrigger>
                                            <SelectValue />
                                          </SelectTrigger>
                                          <SelectContent>
                                            {questionTypes.map((type) => (
                                              <SelectItem key={type.value} value={type.value}>
                                                {type.label}
                                              </SelectItem>
                                            ))}
                                          </SelectContent>
                                        </Select>
                                      </div>
                                    </div>

                                    {needsOptions(question.question_type) && (
                                      <div className="space-y-2">
                                        <div className="flex items-center justify-between">
                                          <Label>Options</Label>
                                          <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={() => addOption(question.id.toString())}
                                          >
                                            <Plus className="w-3 h-3 mr-1" />
                                            Add Option
                                          </Button>
                                        </div>
                                        <div className="space-y-2">
                                          {question.options.map((option, optionIndex) => (
                                            <div key={optionIndex} className="flex items-center gap-2">
                                              <Input
                                                placeholder={`Option ${optionIndex + 1}`}
                                                value={option}
                                                onChange={(e) =>
                                                  updateOption(question.id.toString(), optionIndex, e.target.value)
                                                }
                                              />
                                              {question.options.length > 2 && (
                                                <Button
                                                  variant="ghost"
                                                  size="sm"
                                                  onClick={() => removeOption(question.id.toString(), optionIndex)}
                                                >
                                                  <Trash2 className="w-4 h-4" />
                                                </Button>
                                              )}
                                            </div>
                                          ))}
                                        </div>
                                      </div>
                                    )}

                                    <div className="flex items-center justify-between pt-4 border-t mt-4">
                                      <div className="flex items-center space-x-2">
                                        <Switch
                                          id={`required-${question.id}`}
                                          checked={question.required}
                                          onCheckedChange={(checked) =>
                                            updateQuestion(question.id.toString(), { required: checked })
                                          }
                                        />
                                        <Label htmlFor={`required-${question.id}`}>Required question</Label>
                                      </div>
                                      <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => saveQuestion(question.id.toString())}
                                        disabled={saving || savingQuestionId === question.id.toString() || !isEditMode}
                                        title={!isEditMode ? "You must save the survey first" : "Save changes"}
                                      >
                                        {savingQuestionId === question.id.toString() ? (
                                          "Saving..."
                                        ) : (
                                          <>
                                            <Save className="w-3 h-3 mr-1.5" />
                                            Save
                                          </>
                                        )}
                                      </Button>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            )}
                          </Draggable>
                        ))}
                        {provided.placeholder}
                      </div>
                    )}
                  </Droppable>
                </DragDropContext>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
