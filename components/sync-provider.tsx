"use client"

import { useEffect, useState, useCallback } from "react"
import { useLiveQuery } from "dexie-react-hooks"
import { db } from "@/lib/db"
import { submitSurveyResponse, uploadFile } from "@/app/surveys/actions"
import { toast } from "sonner"
import { useOnlineStatus } from "@/hooks/use-online-status"
import { createClient } from "@/lib/supabase/client"

export function SyncProvider({ children }: { children: React.ReactNode }) {
  const isOnline = useOnlineStatus();
  const [isSyncing, setIsSyncing] = useState(false);

  const unsyncedSubmissions = useLiveQuery(
    () => db.submissions.where("synced").equals(0).toArray(),
    []
  )

  const getCurrentUserId = useCallback(async () => {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    return user?.id;
  }, []);

  const syncData = useCallback(async () => {
    if (!unsyncedSubmissions || unsyncedSubmissions.length === 0) return

    setIsSyncing(true)
    toast.info(`Syncing ${unsyncedSubmissions.length} offline submission(s)...`)

    const currentUserId = await getCurrentUserId();

    for (const submission of unsyncedSubmissions) {
      try {
        const userId = submission.user_id || currentUserId;

        if (!userId) {
          console.error(`Submission #${submission.id} has no user_id and no user is logged in. Skipping.`);
          toast.warn(`Could not sync submission #${submission.id} because user is unknown. Please log in and try again.`);
          continue;
        }

        const responses = { ...submission.responses };
        let allUploadsSuccessful = true;

        for (const questionId in responses) {
          const answer = responses[questionId]
          if (answer instanceof File || answer instanceof Blob) {
            const formData = new FormData()
            const fileName = answer instanceof File ? answer.name : `offline-upload-${questionId}.${answer.type.split("/")[1]}`
            formData.append("file", answer, fileName)
            formData.append("user_id", userId)
            formData.append("source", "offline-sync")

            const uploadResult = await uploadFile(formData)

            if (uploadResult.success) {
              if (uploadResult.presignedUrl && uploadResult.publicUrl) {
                // Large file: upload directly to storage
                const presignedUploadResponse = await fetch(uploadResult.presignedUrl, {
                  method: "PUT",
                  body: answer,
                  headers: {
                    "Content-Type": answer.type,
                  },
                })

                if (presignedUploadResponse.ok) {
                  responses[questionId] = uploadResult.publicUrl
                } else {
                  const errorText = await presignedUploadResponse.text()
                  console.error(`Presigned upload failed for question ${questionId}:`, errorText)
                  toast.error(`Upload failed for submission #${submission.id}: Presigned upload error`)
                  allUploadsSuccessful = false
                  break
                }
              } else if (uploadResult.file_url) {
                // Small file: URL is already in the response
                responses[questionId] = uploadResult.file_url
              }
            } else {
              const errorMessage = uploadResult.error || "An unknown error occurred"
              console.error(`Failed to initiate file upload for question ${questionId}:`, errorMessage)
              toast.error(`Upload failed for submission #${submission.id}: ${errorMessage}`)
              allUploadsSuccessful = false
              break
            }
          }
        }

        if (!allUploadsSuccessful) {
            continue; // Move to the next submission if a file upload failed
        }

        const result = await submitSurveyResponse(
          submission.survey_id,
          responses,
          { source: "offline-sync", user_id: userId } // Use the repaired userId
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
  }, [unsyncedSubmissions, isSyncing, getCurrentUserId])

  useEffect(() => {
    if (isOnline && unsyncedSubmissions && unsyncedSubmissions.length > 0 && !isSyncing) {
      syncData()
    }
  }, [isOnline, unsyncedSubmissions, isSyncing, syncData])

  return <>{children}</>
}
