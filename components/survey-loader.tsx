"use client"

import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { db, Survey } from "@/lib/db"
import { useLiveQuery } from "dexie-react-hooks"
import { Download, Check, Loader2 } from "lucide-react"

interface SurveyLoaderProps {
  survey: Pick<Survey, "id" | "title" | "description">
  // A function to fetch the full survey data from the server
  fetchSurveyData: (surveyId: string) => Promise<Survey>
}

export function SurveyLoader({ survey, fetchSurveyData }: SurveyLoaderProps) {
  const [isLoading, setIsLoading] = useState(false)
  const [isClient, setIsClient] = useState(false)

  useEffect(() => {
    // This component uses browser-specific APIs (IndexedDB),
    // so we need to ensure it only renders on the client.
    setIsClient(true)
  }, [])

  const offlineSurvey = useLiveQuery(
    () => db.surveys.get(survey.id),
    [survey.id]
  )

  const isAvailableOffline = !!offlineSurvey

  const handleSaveOffline = async () => {
    setIsLoading(true)
    try {
      // Fetch the full survey data including questions
      const fullSurvey = await fetchSurveyData(survey.id)

      // Save the full survey to IndexedDB
      await db.surveys.put(fullSurvey)

    } catch (error) {
      console.error("Failed to save survey for offline use:", error)
      alert("Error: Could not save the survey for offline use. Please try again.")
    } finally {
      setIsLoading(false)
    }
  }

  const handleRemoveOffline = async () => {
    setIsLoading(true)
    try {
      await db.surveys.delete(survey.id);
      // Optional: also remove related responses if necessary
    } catch (error) {
        console.error("Failed to remove offline survey:", error)
        alert("Error: Could not remove the offline survey.")
    } finally {
        setIsLoading(false)
    }
  }

  if (!isClient) {
    // Render nothing on the server
    return null
  }

  return (
    <div className="flex items-center space-x-2">
      {isAvailableOffline ? (
        <div className="flex items-center text-green-600">
          <Check className="w-5 h-5 mr-1" />
          <span>Available Offline</span>
          <Button variant="link" onClick={handleRemoveOffline} disabled={isLoading} className="ml-2 text-xs text-red-500">
            (remove)
          </Button>
        </div>
      ) : (
        <Button
          variant="outline"
          size="sm"
          onClick={handleSaveOffline}
          disabled={isLoading}
        >
          {isLoading ? (
            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
          ) : (
            <Download className="w-4 h-4 mr-2" />
          )}
          {isLoading ? "Saving..." : "Save for Offline"}
        </Button>
      )}
    </div>
  )
}