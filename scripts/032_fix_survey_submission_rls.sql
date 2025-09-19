-- This script fixes a bug where survey submissions fail because the
-- service role client cannot read the response it creates due to RLS.
-- This policy grants the service role full access to survey_responses
-- and question_responses, which is required for the submission API.

CREATE POLICY "Service role can access all survey responses"
ON public.survey_responses FOR ALL
USING (auth.role() = 'service_role')
WITH CHECK (auth.role() = 'service_role');

CREATE POLICY "Service role can access all question responses"
ON public.question_responses FOR ALL
USING (auth.role() = 'service_role')
WITH CHECK (auth.role() = 'service_role');
