-- This script fixes a bug where survey submissions fail because the
-- service role client cannot read from the `questions` table to validate
-- question IDs. This is necessary because RLS is apparently enforced
-- for the service role in this environment.
-- The policy is changed to FOR ALL to be more robust and consistent
-- with other service role policies.

-- Drop old policy if it exists to avoid conflicts
DROP POLICY IF EXISTS "Service role can select questions" ON public.questions;

CREATE POLICY "Service role can manage questions"
ON public.questions FOR ALL
USING (auth.role() = 'service_role')
WITH CHECK (auth.role() = 'service_role');
