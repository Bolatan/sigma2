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
import { Plus, Trash2, GripVertical, Save, Eye } from "lucide-react"
import { useRouter } from "next/navigation"
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd"

interface Question {
  id: string
  question_text: string
  question_type: string
  options: string[]
  required: boolean
  settings: Record<string, any>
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

export function SurveyBuilder() {
  const [survey, setSurvey] = useState({
    title: "",
    description: "",
  })
  const [questions, setQuestions] = useState<Question[]>([])
  const [saving, setSaving] = useState(false)
  const router = useRouter()
  const [projects, setProjects] = useState<{ id: string; name: string }[]>([])
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null)
  const [userRole, setUserRole] = useState<string | null>(null)

  useEffect(() => {
    const fetchProjects = async () => {
      const supabase = createClient()
      const { data, error } = await supabase.from("projects").select("id, name")
      if (error) {
        console.error("Error fetching projects:", error)
      } else if (data) {
        setProjects(data)
      }
    }
    const fetchUserRole = async () => {
      const supabase = createClient()
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (user) {
        const { data: profile, error } = await supabase.from("profiles").select("role").eq("id", user.id).single()
        if (error) {
          console.error("Error fetching user role:", error)
        } else if (profile) {
          setUserRole(profile.role)
        }
      }
    }

    fetchProjects()
    fetchUserRole()
  }, [])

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
    setQuestions(questions.map((q) => (q.id === id ? { ...q, ...updates } : q)))
  }

  const deleteQuestion = (id: string) => {
    setQuestions(questions.filter((q) => q.id !== id))
  }

  const addOption = (questionId: string) => {
    const question = questions.find((q) => q.id === questionId)
    if (question) {
      const newOptions = [...question.options, `Option ${question.options.length + 1}`]
      updateQuestion(questionId, { options: newOptions })
    }
  }

  const updateOption = (questionId: string, optionIndex: number, value: string) => {
    const question = questions.find((q) => q.id === questionId)
    if (question) {
      const newOptions = [...question.options]
      newOptions[optionIndex] = value
      updateQuestion(questionId, { options: newOptions })
    }
  }

  const removeOption = (questionId: string, optionIndex: number) => {
    const question = questions.find((q) => q.id === questionId)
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

  const saveSurvey = async (status: "draft" | "active" = "draft") => {
    if (!survey.title.trim()) {
      alert("Please enter a survey title")
      return
    }

    setSaving(true)
    const supabase = createClient()

    try {
      // Get current user
      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (!user) {
        throw new Error("User not authenticated")
      }

      // Create survey
      const { data: surveyData, error: surveyError } = await supabase
        .from("surveys")
        .insert({
          title: survey.title,
          description: survey.description,
          status,
          project_id: selectedProjectId,
          created_by: user.id,
          agent_id: userRole === "agent" ? user.id : null,
        })
        .select()
        .single()

      if (surveyError) throw surveyError

      // Create questions
      if (questions.length > 0) {
        const questionsToInsert = questions.map((q, index) => ({
          survey_id: surveyData.id,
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

      router.push(`/surveys/${surveyData.id}/edit`)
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
            <div>
              <h1 className="text-2xl font-bold text-foreground">Survey Builder</h1>
              <p className="text-muted-foreground">Create and customize your survey</p>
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
                  value={selectedProjectId || ""}
                  onValueChange={(value) => setSelectedProjectId(value === "" ? null : value)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select a project (optional)" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">No Project</SelectItem>
                    {projects.map((project) => (
                      <SelectItem key={project.id} value={project.id}>
                        {project.name}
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
                          <Draggable key={question.id} draggableId={question.id} index={index}>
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
                                      <Button variant="ghost" size="sm" onClick={() => deleteQuestion(question.id)}>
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
                                            updateQuestion(question.id, { question_text: e.target.value })
                                          }
                                        />
                                      </div>
                                      <div className="space-y-2">
                                        <Label>Question Type</Label>
                                        <Select
                                          value={question.question_type}
                                          onValueChange={(value) =>
                                            updateQuestion(question.id, { question_type: value })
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
                                          <Button variant="outline" size="sm" onClick={() => addOption(question.id)}>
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
                                                onChange={(e) => updateOption(question.id, optionIndex, e.target.value)}
                                              />
                                              {question.options.length > 2 && (
                                                <Button
                                                  variant="ghost"
                                                  size="sm"
                                                  onClick={() => removeOption(question.id, optionIndex)}
                                                >
                                                  <Trash2 className="w-4 h-4" />
                                                </Button>
                                              )}
                                            </div>
                                          ))}
                                        </div>
                                      </div>
                                    )}

                                    <div className="flex items-center space-x-2">
                                      <Switch
                                        id={`required-${question.id}`}
                                        checked={question.required}
                                        onCheckedChange={(checked) =>
                                          updateQuestion(question.id, { required: checked })
                                        }
                                      />
                                      <Label htmlFor={`required-${question.id}`}>Required question</Label>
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
