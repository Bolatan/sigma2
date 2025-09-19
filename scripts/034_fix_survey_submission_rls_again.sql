-- This script fixes a bug where survey submissions fail because the
-- service role client cannot read the response it creates due to RLS.
-- This policy grants the service role SELECT access to surveys,
-- survey_responses and question_responses, which is required for the
-- submission API to function correctly.

CREATE POLICY "Service role can select surveys"
ON public.surveys FOR SELECT
USING (auth.role() = 'service_role');

CREATE POLICY "Service role can select survey responses"
ON public.survey_responses FOR SELECT
USING (auth.role() = 'service_role');

CREATE POLICY "Service role can select question responses"
ON public.question_responses FOR SELECT
USING (auth.role() = 'service_role');
