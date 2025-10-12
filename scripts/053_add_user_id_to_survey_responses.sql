-- Add user_id to survey_responses
ALTER TABLE public.survey_responses
ADD COLUMN user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL;

-- Create an index on the new user_id column
CREATE INDEX idx_survey_responses_user_id ON public.survey_responses(user_id);

-- Update RLS policy to allow users to view their own responses
DROP POLICY IF EXISTS "Survey creators can view responses" ON public.survey_responses;
CREATE POLICY "Users can view their own responses" ON public.survey_responses
  FOR SELECT USING (user_id = auth.uid());

-- Allow survey creators to view all responses to their surveys
CREATE POLICY "Survey creators can view all responses to their surveys" ON public.survey_responses
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.surveys
      WHERE id = survey_responses.survey_id AND created_by = auth.uid()
    )
  );