"use client"

import { useEffect, useState } from "react"
import { useLiveQuery } from "dexie-react-hooks"
import { db } from "@/lib/db"
import { submitSurveyResponse, uploadFile } from "@/app/surveys/actions"
import { Toaster, toast } from "sonner"
import { useOnlineStatus } from "@/hooks/use-online-status";

export function SyncProvider({ children }: { children: React.ReactNode }) {
  const isOnline = useOnlineStatus();
  const [isSyncing, setIsSyncing] = useState(false);

  const unsyncedSubmissions = useLiveQuery(
    () => db.submissions.where("synced").equals(0).toArray(),
    []
  )

  useEffect(() => {
    if (isOnline && unsyncedSubmissions && unsyncedSubmissions.length > 0 && !isSyncing) {
      syncData()
    }
  }, [isOnline, unsyncedSubmissions, isSyncing])

  const syncData = async () => {
    if (!unsyncedSubmissions || unsyncedSubmissions.length === 0) return

    setIsSyncing(true)
    toast.info(`Syncing ${unsyncedSubmissions.length} offline submission(s)...`)

    for (const submission of unsyncedSubmissions) {
      try {
        const responses = submission.responses;
        let allUploadsSuccessful = true;

        // Handle file uploads (if any) before submitting the survey response
        for (const questionId in responses) {
          const answer = responses[questionId]
          if (answer instanceof File || answer instanceof Blob) {
            const formData = new FormData();
            const fileName = answer instanceof File ? answer.name : `offline-upload-${questionId}.${answer.type.split("/")[1]}`;
            formData.append("file", answer, fileName);
            formData.append("user_id", submission.user_id);
            formData.append("source", "offline-sync");

            const uploadResult = await uploadFile(formData);
            if (uploadResult.success && uploadResult.file_url) {
              responses[questionId] = uploadResult.file_url
            } else {
              const errorMessage = uploadResult.error || "An unknown error occurred"
              console.error(`Failed to upload file for question ${questionId}:`, errorMessage)
              toast.error(`Upload failed for submission #${submission.id}: ${errorMessage}`)
              allUploadsSuccessful = false
              break // Exit the loop for this submission
            }
          }
        }

        if (!allUploadsSuccessful) {
            continue; // Move to the next submission if a file upload failed
        }

        const result = await submitSurveyResponse(
          submission.survey_id,
          responses,
          { source: "offline-sync", user_id: submission.user_id }
        )

        if (result.success) {
          await db.submissions.update(submission.id!, { synced: 1 })
          toast.success(`Submission #${submission.id} synced successfully!`)
        } else {
          throw new Error(result.error?.message || "Unknown error during submission")
        }
      } catch (error) {
        console.error(`Failed to sync submission #${submission.id}:`, error)
        toast.error(`Failed to sync submission #${submission.id}. It will be retried later.`)
      }
    }

    setIsSyncing(false)
    const remaining = await db.submissions.where("synced").equals(0).count();
    if (remaining === 0) {
        toast.success("All offline data has been successfully synced.");
    }
  }

  return (
    <>
      <Toaster richColors />
      {children}
    </>
  )
}
