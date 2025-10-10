-- Add the audio_recording_url column to the survey_responses table
ALTER TABLE public.survey_responses
ADD COLUMN audio_recording_url TEXT;

-- Add a comment to the new column
COMMENT ON COLUMN public.survey_responses.audio_recording_url IS 'URL to the uploaded audio recording for the survey submission.';