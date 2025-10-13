import { useState, useEffect, useCallback } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, Submission } from '@/lib/db';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

export function useOfflineSurvey(surveyId: string) {
  const router = useRouter();
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [responses, setResponses] = useState<Record<string, any>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const survey = useLiveQuery(
    () => db.surveys.get(surveyId),
    [surveyId]
  );

  useEffect(() => {
    if (survey) {
      setIsLoaded(true);
    }
  }, [survey]);

  const questions = survey?.questions.sort((a, b) => a.order_index - b.order_index) || [];
  const currentQuestion = questions[currentQuestionIndex];
  const isLastQuestion = currentQuestionIndex === questions.length - 1;

  const updateResponse = useCallback((questionId: string, value: any) => {
    setResponses(prev => ({ ...prev, [questionId]: value }));
  }, []);

  const goToNext = () => {
    if (currentQuestionIndex < questions.length - 1) {
      setCurrentQuestionIndex(prev => prev + 1);
    }
  };

  const goToPrevious = () => {
    if (currentQuestionIndex > 0) {
      setCurrentQuestionIndex(prev => prev - 1);
    }
  };

  const submitSurvey = async () => {
    if (!survey) {
      setError("Survey data is not available.");
      return;
    }

    setIsSubmitting(true);
    try {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();

      if (!user) {
        setError("You must be logged in to submit a survey.");
        setIsSubmitting(false);
        return;
      }

      const submission: Submission = {
        survey_id: survey.id,
        user_id: user.id,
        responses,
        created_at: new Date(),
        synced: false,
      };

      await db.submissions.add(submission);

      // Optionally, clear the cached survey data after submission
      // await db.surveys.delete(survey.id);

      router.push(`/surveys/${survey.id}/thank-you`);

    } catch (e) {
      console.error("Failed to save submission:", e);
      setError("An error occurred while saving your responses. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return {
    survey,
    questions,
    currentQuestion,
    currentQuestionIndex,
    isLastQuestion,
    responses,
    isSubmitting,
    isLoaded,
    error,
    updateResponse,
    goToNext,
    goToPrevious,
    submitSurvey,
    progress: ((currentQuestionIndex + 1) / (questions.length || 1)) * 100
  };
}