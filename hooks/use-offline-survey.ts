import { useState, useEffect, useCallback, useRef } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useRouter } from 'next/navigation';
import { db, Survey, Submission } from '@/lib/offline-db';

export function useOfflineSurvey(surveyId: string) {
  const router = useRouter();

  // Fetch survey data from IndexedDB
  const survey = useLiveQuery(() => db.surveys.get(surveyId), [surveyId]);

  // State management
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [responses, setResponses] = useState<Record<string, any>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [location, setLocation] = useState<{ latitude: number; longitude: number } | null>(null);
  const [uploading, setUploading] = useState<Record<string, boolean>>({});

  // Audio recording state
  const [isRecording, setIsRecording] = useState(false);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  // Geolocation
  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setLocation({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          });
        },
        (error) => {
          console.error("Error getting user location:", error);
        }
      );
    }
  }, []);

  const currentQuestion = survey?.questions[currentQuestionIndex];
  const totalQuestions = survey?.questions.length ?? 0;
  const isLastQuestion = currentQuestionIndex === totalQuestions - 1;
  const progress = totalQuestions > 0 ? ((currentQuestionIndex + 1) / totalQuestions) * 100 : 0;

  const updateResponse = (questionId: string, value: any) => {
    setResponses((prev) => ({
      ...prev,
      [questionId]: value,
    }));
    if (errors[questionId]) {
      setErrors((prev) => {
        const newErrors = { ...prev };
        delete newErrors[questionId];
        return newErrors;
      });
    }
  };

  const validateCurrentQuestion = () => {
    if (currentQuestion?.required && !responses[currentQuestion.id]) {
      setErrors((prev) => ({
        ...prev,
        [currentQuestion.id]: "This question is required",
      }));
      return false;
    }
    return true;
  };

  const goToNext = () => {
    if (!validateCurrentQuestion()) return;

    if (isLastQuestion) {
      submitSurvey();
    } else {
      setCurrentQuestionIndex((prev) => prev + 1);
    }
  };

  const goToPrevious = () => {
    if (currentQuestionIndex > 0) {
      setCurrentQuestionIndex((prev) => prev - 1);
    }
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaRecorderRef.current = new MediaRecorder(stream);
      audioChunksRef.current = [];

      mediaRecorderRef.current.ondataavailable = (event) => {
        audioChunksRef.current.push(event.data);
      };

      mediaRecorderRef.current.onstop = () => {
        const completeAudioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        setAudioBlob(completeAudioBlob);
      };

      mediaRecorderRef.current.start();
      setIsRecording(true);
    } catch (error) {
      console.error("Error starting recording:", error);
      alert("Could not start recording. Please ensure you have given microphone permissions.");
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const submitSurvey = useCallback(async () => {
    if (!survey) return;

    const newErrors: Record<string, string> = {};
    survey.questions.forEach((q) => {
      if (q.required && !responses[q.id]) {
        newErrors[q.id] = "This question is required";
      }
    });

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      const firstErrorIndex = survey.questions.findIndex((q) => newErrors[q.id]);
      if (firstErrorIndex !== -1) {
        setCurrentQuestionIndex(firstErrorIndex);
      }
      alert("Please answer all required questions before submitting.");
      return;
    }

    setIsSubmitting(true);
    if (isRecording) {
      stopRecording();
    }

    try {
      const submission: Submission = {
        id: window.crypto.randomUUID(),
        survey_id: survey.id,
        responses: responses,
        created_at: new Date().toISOString(),
        synced: false,
        latitude: location?.latitude,
        longitude: location?.longitude,
        audio_recording: audioBlob ?? undefined,
      };

      await db.submissions.add(submission);

      for (const questionId in responses) {
        const response = responses[questionId];
        if (response instanceof File) {
          await db.fileUploads.add({
            submission_id: submission.id,
            question_id: questionId,
            file_name: response.name,
            file_type: response.type,
            file_data: response,
          });
        }
      }

      router.push(`/survey/${survey.id}/thank-you`);
    } catch (error) {
      console.error("Failed to save submission locally:", error);
      alert("There was an error saving your response locally. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }, [survey, responses, location, router, audioBlob, isRecording]);

  return {
    survey,
    currentQuestion,
    currentQuestionIndex,
    totalQuestions,
    isLastQuestion,
    progress,
    responses,
    errors,
    isSubmitting,
    isRecording,
    uploading,
    updateResponse,
    goToNext,
    goToPrevious,
    startRecording,
    stopRecording,
  };
}