"use client"

import { useState, useEffect } from "react"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Checkbox } from "@/components/ui/checkbox"
import { Button } from "@/components/ui/button"
import { Star } from "lucide-react"
import { AudioRecorder } from "@/components/audio-recorder"
import { cn } from "@/lib/utils"

interface Question {
  id: string
  question_text: string
  question_type: string
  options: string[]
  required: boolean
  settings: Record<string, any>
  file_url?: string
}

interface QuestionRendererProps {
  question: Question
  value: any
  onChange: (value: any) => void
  error?: string
}

export function QuestionRenderer({ question, value, onChange, error }: QuestionRendererProps) {
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [videoPreview, setVideoPreview] = useState<string | null>(null)

  useEffect(() => {
    if (question.question_type === "picture_upload") {
      if (typeof value === "string") {
        setImagePreview(value)
      } else if (value instanceof File) {
        const objectUrl = URL.createObjectURL(value)
        setImagePreview(objectUrl)
        return () => URL.revokeObjectURL(objectUrl)
      } else {
        setImagePreview(null)
      }
    }
    if (question.question_type === "video_upload") {
      if (typeof value === "string") {
        setVideoPreview(value)
      } else if (value instanceof File) {
        const objectUrl = URL.createObjectURL(value)
        setVideoPreview(objectUrl)
        return () => URL.revokeObjectURL(objectUrl)
      } else {
        setVideoPreview(null)
      }
    }
  }, [value, question.question_type])

  const renderQuestion = () => {
    switch (question.question_type) {
      case "single_choice":
        return (
          <RadioGroup value={value || ""} onValueChange={onChange}>
            <div className="space-y-3">
              {question.options.map((option, index) => (
                <div key={index} className="flex items-center space-x-2">
                  <RadioGroupItem value={option} id={`${question.id}-${index}`} />
                  <Label htmlFor={`${question.id}-${index}`} className="cursor-pointer">
                    {option}
                  </Label>
                </div>
              ))}
            </div>
          </RadioGroup>
        )

      case "multiple_choice":
        const selectedOptions = value || []
        return (
          <div className="space-y-3">
            {question.options.map((option, index) => (
              <div key={index} className="flex items-center space-x-2">
                <Checkbox
                  id={`${question.id}-${index}`}
                  checked={selectedOptions.includes(option)}
                  onCheckedChange={(checked) => {
                    if (checked) {
                      onChange([...selectedOptions, option])
                    } else {
                      onChange(selectedOptions.filter((item: string) => item !== option))
                    }
                  }}
                />
                <Label htmlFor={`${question.id}-${index}`} className="cursor-pointer">
                  {option}
                </Label>
              </div>
            ))}
          </div>
        )

      case "text_short":
        return (
          <Input
            placeholder="Enter your answer"
            value={value || ""}
            onChange={(e) => onChange(e.target.value)}
            className="w-full"
          />
        )

      case "text_long":
        return (
          <Textarea
            placeholder="Enter your detailed answer"
            value={value || ""}
            onChange={(e) => onChange(e.target.value)}
            className="w-full min-h-[120px]"
          />
        )

      case "email":
        return (
          <Input
            type="email"
            placeholder="Enter your email address"
            value={value || ""}
            onChange={(e) => onChange(e.target.value)}
            className="w-full"
          />
        )

      case "number":
        return (
          <Input
            type="number"
            placeholder="Enter a number"
            value={value || ""}
            onChange={(e) => onChange(e.target.value)}
            className="w-full"
          />
        )

      case "date":
        return <Input type="date" value={value || ""} onChange={(e) => onChange(e.target.value)} className="w-full" />

      case "yes_no":
        return (
          <RadioGroup value={value || ""} onValueChange={onChange}>
            <div className="flex flex-col sm:flex-row sm:space-x-6 sm:space-y-0 space-y-3">
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="yes" id={`${question.id}-yes`} />
                <Label htmlFor={`${question.id}-yes`} className="cursor-pointer">
                  Yes
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="no" id={`${question.id}-no`} />
                <Label htmlFor={`${question.id}-no`} className="cursor-pointer">
                  No
                </Label>
              </div>
            </div>
          </RadioGroup>
        )

      case "rating_scale":
        const maxRating = question.settings?.max_rating || 5
        const selectedRating = value || 0
        return (
          <div className="space-y-4">
            <div className="flex items-center justify-between text-sm text-muted-foreground">
              <span>Poor</span>
              <span>Excellent</span>
            </div>
            <div className="flex justify-center space-x-2 flex-wrap">
              {Array.from({ length: maxRating }, (_, index) => {
                const rating = index + 1
                return (
                  <Button
                    key={rating}
                    variant="ghost"
                    size="sm"
                    className={cn(
                      "p-2 hover:bg-primary/10",
                      selectedRating >= rating ? "text-primary" : "text-muted-foreground",
                    )}
                    onClick={() => onChange(rating)}
                  >
                    <Star className={cn("w-6 h-6", selectedRating >= rating ? "fill-current" : "")} />
                  </Button>
                )
              })}
            </div>
            <div className="text-center text-sm text-muted-foreground">
              {selectedRating > 0 && `${selectedRating} out of ${maxRating} stars`}
            </div>
          </div>
        )

      case "picture_upload":
        return (
          <div className="space-y-4">
            <Input
              type="file"
              accept="image/*"
              onChange={(e) => onChange(e.target.files ? e.target.files[0] : null)}
              className="w-full"
            />
            {imagePreview && (
              <div className="mt-4">
                <img src={imagePreview} alt="Image preview" className="rounded-md object-cover w-48 h-48" />
              </div>
            )}
          </div>
        )

      case "video_upload":
        return (
          <div className="space-y-4">
            <Input
              type="file"
              accept="video/*"
              onChange={(e) => {
                const file = e.target.files ? e.target.files[0] : null
                if (file && file.size > 10 * 1024 * 1024) {
                  alert("File size exceeds 10MB limit.")
                  return
                }
                onChange(file)
              }}
              className="w-full"
            />
            <p className="text-sm text-muted-foreground">Max file size: 10MB</p>
            {videoPreview && (
              <div className="mt-4">
                <video controls src={videoPreview} className="rounded-md w-full max-w-md" />
              </div>
            )}
          </div>
        )

      case "audio_recording":
        return <AudioRecorder value={value} onChange={onChange} />

      default:
        return <div className="text-muted-foreground">Question type "{question.question_type}" not supported yet.</div>
    }
  }

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label className="text-lg font-medium text-foreground">
          {question.question_text}
          {question.required && <span className="text-destructive ml-1">*</span>}
        </Label>
        {error && <p className="text-sm text-destructive">{error}</p>}
      </div>
      {renderQuestion()}
    </div>
  )
}
