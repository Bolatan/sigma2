-- This script fixes a bug where survey submissions fail because the
-- service role client cannot read from the `questions` table to validate
-- question IDs. This is necessary because RLS is apparently enforced
-- for the service role in this environment.

CREATE POLICY "Service role can select questions"
ON public.questions FOR SELECT
USING (auth.role() = 'service_role');
