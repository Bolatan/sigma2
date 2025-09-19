-- This script fixes a bug where survey submissions fail because the
-- service role client cannot read the response it creates due to RLS,
-- and also cannot clean up orphaned responses on failure.
-- This policy grants the service role full access to survey_responses
-- and question_responses, and SELECT access to surveys, which is
-- required for the submission API to function correctly.

-- Drop old policies if they exist, to avoid conflicts
DROP POLICY IF EXISTS "Service role can select surveys" ON public.surveys;
DROP POLICY IF EXISTS "Service role can select survey responses" ON public.survey_responses;
DROP POLICY IF EXISTS "Service role can select question responses" ON public.question_responses;
DROP POLICY IF EXISTS "Service role can manage survey submissions" ON public.survey_responses;
DROP POLICY IF EXISTS "Service role can manage question responses" ON public.question_responses;


CREATE POLICY "Service role can select surveys"
ON public.surveys FOR SELECT
USING (auth.role() = 'service_role');

CREATE POLICY "Service role can manage survey submissions"
ON public.survey_responses FOR ALL
USING (auth.role() = 'service_role')
WITH CHECK (auth.role() = 'service_role');

CREATE POLICY "Service role can manage question responses"
ON public.question_responses FOR ALL
USING (auth.role() = 'service_role')
WITH CHECK (auth.role() = 'service_role');
