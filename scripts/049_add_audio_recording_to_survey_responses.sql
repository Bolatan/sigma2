-- Add audio_recording_url to survey_responses table
ALTER TABLE public.survey_responses
ADD COLUMN audio_recording_url TEXT;

-- Create a policy to allow users to update the audio_recording_url
CREATE POLICY "Users can update their own survey responses"
ON public.survey_responses
FOR UPDATE
USING (auth.uid() = (SELECT created_by FROM surveys WHERE id = survey_id));

-- Grant permissions for the new column
GRANT UPDATE (audio_recording_url) ON public.survey_responses TO authenticated;