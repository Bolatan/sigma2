-- This script fixes a critical bug where clients could not view survey analytics
-- even for surveys assigned to their company.
--
-- The root cause was that an older migration (058) created overly restrictive
-- RLS policies on the `survey_responses` and `question_responses` tables.
-- A later migration (062) attempted to fix this but failed to drop the old
-- policies because it used the wrong policy names in the DROP statements.
--
-- This script definitively resolves the issue by:
-- 1. Dropping the incorrect, legacy policies by their correct names.
-- 2. Re-applying the correct, more permissive policies that check for access
--    on the parent survey, ensuring clients can view analytics as intended.

-- Drop the incorrect, restrictive policies from the old migration (058)
DROP POLICY IF EXISTS "Allow unified read access to survey responses" ON public.survey_responses;
DROP POLICY IF EXISTS "Allow unified read access to question responses" ON public.question_responses;

-- Drop and recreate the correct policies to ensure idempotency
DROP POLICY IF EXISTS "Allow authenticated users to view survey responses" ON public.survey_responses;
CREATE POLICY "Allow authenticated users to view survey responses"
ON public.survey_responses FOR SELECT
TO authenticated
USING (
  -- The user can see the response if they can see the parent survey
  EXISTS (
    SELECT 1
    FROM surveys s
    WHERE s.id = survey_responses.survey_id
  )
);

DROP POLICY IF EXISTS "Allow authenticated users to view question responses" ON public.question_responses;
CREATE POLICY "Allow authenticated users to view question responses"
ON public.question_responses FOR SELECT
TO authenticated
USING (
  -- The user can see the question response if they can see the parent survey response,
  -- which in turn checks the parent survey.
  EXISTS (
    SELECT 1
    FROM survey_responses sr
    WHERE sr.id = question_responses.survey_response_id
  )
);