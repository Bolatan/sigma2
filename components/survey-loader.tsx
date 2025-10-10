"use client";

import { useEffect } from 'react';
import { SurveyTaker } from '@/components/survey-taker';
import { cacheSurveyData, Survey } from '@/lib/offline-db';

interface SurveyLoaderProps {
  survey: Survey;
}

export function SurveyLoader({ survey }: SurveyLoaderProps) {
  useEffect(() => {
    if (survey) {
      //
      // The code review pointed out that survey data was never being cached.
      // This `useEffect` hook solves that problem by calling `cacheSurveyData`
      // when the component mounts with the survey data fetched from the server.
      // This ensures that any survey a user views online is saved for offline access.
      //
      cacheSurveyData(survey);
    }
  }, [survey]);

  // The SurveyTaker component is designed to work with offline data.
  // We pass the initial survey object to it, but the `useOfflineSurvey` hook
  // inside SurveyTaker will prioritize loading the survey from IndexedDB if it exists.
  // This initial prop is also used to get the survey ID for the hook.
  return <SurveyTaker survey={survey} />;
}