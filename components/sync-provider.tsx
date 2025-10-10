"use client";

import { createContext, useContext, useEffect, useState, useCallback, ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/lib/offline-db';
import { createClient } from '@/lib/supabase/client';
import { uploadFile } from '@/app/surveys/actions';

// Define the shape of the sync status context
interface SyncContextType {
  isOnline: boolean;
  isSyncing: boolean;
  lastSync: Date | null;
  pendingSubmissions: number;
}

// Create the context with a default value
const SyncContext = createContext<SyncContextType>({
  isOnline: true,
  isSyncing: false,
  lastSync: null,
  pendingSubmissions: 0,
});

// Custom hook to use the sync context
export const useSync = () => useContext(SyncContext);

interface SyncProviderProps {
  children: ReactNode;
}

export function SyncProvider({ children }: SyncProviderProps) {
  const supabase = createClient();
  const [isOnline, setIsOnline] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSync, setLastSync] = useState<Date | null>(null);

  // Get the count of unsynced submissions from IndexedDB
  const pendingSubmissions = useLiveQuery(() => db.submissions.where('synced').equals(0).count(), []);

  // Function to handle the synchronization process
  const syncData = useCallback(async () => {
    if (!navigator.onLine || isSyncing) {
      setIsOnline(false);
      return;
    }

    setIsOnline(true);
    setIsSyncing(true);

    try {
      const unsynced = await db.submissions.where('synced').equals(0).toArray();
      if (unsynced.length === 0) {
        setIsSyncing(false);
        return;
      }

      for (const submission of unsynced) {
        const updatedResponses = { ...submission.responses };
        let audioRecordingUrl: string | null = null;

        // 1. Upload survey-level audio recording
        if (submission.audio_recording) {
          const audioFormData = new FormData();
          const fileName = `submission-${submission.id}-audio.webm`;
          audioFormData.append('file', submission.audio_recording, fileName);

          const result = await uploadFile(audioFormData);
          if (result.file_url) {
            audioRecordingUrl = result.file_url;
          } else {
            console.error("Failed to upload audio recording:", result.error);
          }
        }

        // 2. Upload any files associated with the submission questions
        const fileUploads = await db.fileUploads.where('submission_id').equals(submission.id).toArray();
        for (const fileUpload of fileUploads) {
          const fileFormData = new FormData();
          fileFormData.append('file', fileUpload.file_data, fileUpload.file_name);

          const result = await uploadFile(fileFormData);

          if (result.file_url) {
            updatedResponses[fileUpload.question_id] = result.file_url;
            await db.fileUploads.delete(fileUpload.id!);
          } else {
            throw new Error(`Failed to upload file for question ${fileUpload.question_id}: ${result.error}`);
          }
        }

        // 3. Submit the survey data with URLs for uploaded files
        const response = await fetch(`/api/surveys/${submission.survey_id}/submit`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            responses: updatedResponses,
            respondentData: {
              latitude: submission.latitude,
              longitude: submission.longitude,
              user_agent: navigator.userAgent,
              timestamp: submission.created_at,
            },
            responseId: submission.id,
            audio_recording_url: audioRecordingUrl,
          }),
        });

        if (!response.ok) {
          throw new Error('Failed to submit survey data to the server.');
        }

        // 4. Mark the submission as synced in IndexedDB
        await db.submissions.update(submission.id, { synced: true });
      }

      setLastSync(new Date());
    } catch (error) {
      console.error("Synchronization failed:", error);
    } finally {
      setIsSyncing(false);
    }
  }, [isSyncing, supabase]);

  // Set up event listeners for network status changes
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      syncData();
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Initial check
    if (navigator.onLine) {
      handleOnline();
    } else {
      handleOffline();
    }

    // Set up a periodic sync interval
    const interval = setInterval(syncData, 5 * 60 * 1000); // every 5 minutes

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      clearInterval(interval);
    };
  }, [syncData]);

  return (
    <SyncContext.Provider value={{ isOnline, isSyncing, lastSync, pendingSubmissions: pendingSubmissions ?? 0 }}>
      {children}
    </SyncContext.Provider>
  );
}