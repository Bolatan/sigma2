"use client";

import { useOfflineSurvey } from '@/hooks/use-offline-survey';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { ChevronLeft, ChevronRight, Loader2, Mic, StopCircle } from "lucide-react";
import { QuestionRenderer } from "@/components/question-renderer";
import { SyncStatus } from './sync-status';
import { Survey } from '@/lib/offline-db';

interface SurveyTakerProps {
  survey: Survey;
}

export function SurveyTaker({ survey: initialSurvey }: SurveyTakerProps) {
  // Use the custom hook to manage all survey logic
  const {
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
  } = useOfflineSurvey(initialSurvey.id);

  // Show a loading indicator while the survey is being loaded from IndexedDB
  if (!survey || !currentQuestion) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <Loader2 className="w-8 h-8 animate-spin" />
        <p className="ml-2">Loading Survey...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-background to-muted/50">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12 max-w-3xl">
        <div className="space-y-6">
          {/* Sync Status Indicator */}
          <SyncStatus />

          {/* Survey Header */}
          <Card className="shadow-lg border-0 bg-card/95 backdrop-blur-sm">
            <CardHeader className="text-center">
              <CardTitle className="text-2xl sm:text-3xl font-bold text-primary">{survey.title}</CardTitle>
              {survey.description && <CardDescription className="text-base sm:text-lg mt-2">{survey.description}</CardDescription>}
            </CardHeader>
            <CardContent className="px-4 sm:px-6 pb-6">
              <div className="space-y-2">
                <div className="flex justify-between text-sm text-muted-foreground">
                  <span>
                    Question {currentQuestionIndex + 1} of {totalQuestions}
                  </span>
                  <span>{Math.round(progress)}% complete</span>
                </div>
                <Progress value={progress} className="h-2" />
              </div>
            </CardContent>
          </Card>

          {/* Audio Recording Controls */}
          <Card className="shadow-lg border-0 bg-card/95 backdrop-blur">
            <CardContent className="p-4 sm:p-6 flex items-center justify-center gap-4">
              <Button
                onClick={isRecording ? stopRecording : startRecording}
                disabled={isSubmitting}
                variant={isRecording ? "destructive" : "outline"}
                className="flex items-center gap-2"
              >
                {isRecording ? <StopCircle className="w-5 h-5 animate-pulse" /> : <Mic className="w-5 h-5" />}
                <span>{isRecording ? "Stop Recording" : "Start Recording"}</span>
              </Button>
            </CardContent>
          </Card>

          {/* Current Question */}
          <Card className="shadow-lg border-0 bg-card/95 backdrop-blur-sm">
            <CardContent className="p-4 sm:p-6 md:p-8">
              {uploading[currentQuestion.id] ? (
                <div className="flex items-center justify-center p-8">
                  <Loader2 className="w-8 h-8 animate-spin text-primary" />
                  <span className="ml-4 text-muted-foreground">Uploading file...</span>
                </div>
              ) : (
                <QuestionRenderer
                  question={currentQuestion}
                  value={responses[currentQuestion.id]}
                  onChange={(value) => updateResponse(currentQuestion.id, value)}
                  error={errors[currentQuestion.id]}
                />
              )}
            </CardContent>
          </Card>

          {/* Navigation */}
          <div className="flex justify-between items-center">
            <Button
              variant="outline"
              onClick={goToPrevious}
              disabled={currentQuestionIndex === 0 || isSubmitting}
              className="flex items-center gap-2"
            >
              <ChevronLeft className="w-4 h-4" />
              Previous
            </Button>

            <Button
              onClick={goToNext}
              disabled={isSubmitting}
              className="flex items-center gap-2"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Submitting...
                </>
              ) : isLastQuestion ? (
                "Submit Survey"
              ) : (
                <>
                  Next
                  <ChevronRight className="w-4 h-4" />
                </>
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}