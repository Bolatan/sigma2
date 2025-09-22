-- This script attempts to fix the survey submission issue by re-introducing
-- a specific RLS policy for the service_role. The default RLS bypass for
-- the service_role does not appear to be working as expected in this environment.
-- This policy explicitly grants the service_role full access to survey_responses
-- and question_responses, which is required for the submission API to function correctly.

-- Drop the policies first to ensure a clean state.
DROP POLICY IF EXISTS "Service role can manage survey submissions" ON public.survey_responses;
DROP POLICY IF EXISTS "Service role can manage question responses" ON public.question_responses;

-- Create a policy that gives the service_role full access to survey_responses.
CREATE POLICY "Service role can manage survey submissions"
ON public.survey_responses FOR ALL
USING (auth.role() = 'service_role')
WITH CHECK (auth.role() = 'service_role');

-- Grant service_role access to question_responses as well.
CREATE POLICY "Service role can manage question responses"
ON public.question_responses FOR ALL
USING (auth.role() = 'service_role')
WITH CHECK (auth.role() = 'service_role');
