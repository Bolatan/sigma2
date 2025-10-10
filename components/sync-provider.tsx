"use client"

import { createContext, useContext, useEffect, useState, useCallback, ReactNode } from "react"
import { useLiveQuery } from "dexie-react-hooks"
import { db, Submission } from "@/lib/offline-db"
import { submitSurveyResponse, uploadFile } from "@/app/surveys/actions"
import { toast } from "sonner"

interface SyncContextType {
  isOnline: boolean
  isSyncing: boolean
  lastSync: Date | null
  pendingSubmissions: number
}

const SyncContext = createContext<SyncContextType>({
  isOnline: true,
  isSyncing: false,
  lastSync: null,
  pendingSubmissions: 0,
})

export const useSync = () => useContext(SyncContext)

interface SyncProviderProps {
  children: ReactNode
}

export function SyncProvider({ children }: SyncProviderProps) {
  const [isOnline, setIsOnline] = useState(true)
  const [isSyncing, setIsSyncing] = useState(false)
  const [lastSync, setLastSync] = useState<Date | null>(null)

  const pendingSubmissions = useLiveQuery(() => db.submissions.where("synced").equals(0).count(), [])

  const syncData = useCallback(async () => {
    if (!isOnline || isSyncing) {
      return
    }

    setIsSyncing(true)
    toast.info("Starting data synchronization...")

    try {
      const unsynced = await db.submissions.where("synced").equals(0).toArray()
      if (unsynced.length === 0) {
        toast.success("Data is already up to date.")
        setIsSyncing(false)
        return
      }

      toast.info(`Syncing ${unsynced.length} pending submission(s).`)

      for (const submission of unsynced) {
        let submissionToSync: Submission = { ...submission, responses: { ...submission.responses } }

        // 1. Handle audio recording upload
        if (submission.audio_recording instanceof Blob) {
          const audioFormData = new FormData()
          audioFormData.append("file", submission.audio_recording, `audio_${submission.id}.webm`)
          const result = await uploadFile(audioFormData)
          if (result.success && result.url) {
            // Attach the URL to the submission object to be sent to the server
            submissionToSync.audio_recording_url = result.url
          } else {
            toast.error(`Failed to upload audio for submission ${submission.id}.`)
            console.error("Audio upload error:", result.error)
            continue // Skip to next submission
          }
        }

        // 2. Handle file question uploads
        const fileUploads = await db.fileUploads.where("submission_id").equals(submission.id!).toArray()

        for (const fileUpload of fileUploads) {
          const fileFormData = new FormData()
          fileFormData.append("file", fileUpload.file_data, fileUpload.file_name)
          const result = await uploadFile(fileFormData)
          if (result.success && result.url) {
            submissionToSync.responses[fileUpload.question_id] = result.url
            await db.fileUploads.delete(fileUpload.id!)
          } else {
            toast.error(`Failed to upload file for question ${fileUpload.question_id}.`)
            console.error("File upload error:", result.error)
            // Decide on error handling: continue or stop?
            // For now, we'll try to sync the rest of the submission.
          }
        }

        // 3. Submit the processed survey response
        const submitResult = await submitSurveyResponse(submissionToSync)

        if (submitResult.success) {
          await db.submissions.update(submission.id!, { synced: true })
          toast.success(`Submission ${submission.id!.substring(0, 8)} synced successfully.`)
        } else {
          toast.error(`Failed to sync submission ${submission.id!.substring(0, 8)}.`)
          console.error("Submission sync error:", submitResult.error)
        }
      }

      setLastSync(new Date())
      toast.success("Synchronization complete.")
    } catch (error) {
      console.error("Synchronization failed:", error)
      toast.error("An unexpected error occurred during synchronization.")
    } finally {
      setIsSyncing(false)
    }
  }, [isOnline, isSyncing])

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true)
      syncData()
    }
    const handleOffline = () => setIsOnline(false)

    window.addEventListener("online", handleOnline)
    window.addEventListener("offline", handleOffline)

    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker.ready.then(() => {
        if (navigator.onLine) {
          handleOnline()
        } else {
          handleOffline()
        }
      })
    }

    const interval = setInterval(syncData, 5 * 60 * 1000)

    return () => {
      window.removeEventListener("online", handleOnline)
      window.removeEventListener("offline", handleOffline)
      clearInterval(interval)
    }
  }, [syncData])

  return (
    <SyncContext.Provider value={{ isOnline, isSyncing, lastSync, pendingSubmissions: pendingSubmissions ?? 0 }}>
      {children}
    </SyncContext.Provider>
  )
}