-- This script reverts the restrictive RLS policies for survey submissions
-- back to the original permissive policies, allowing public survey submissions.
-- This fixes a bug where the service role client was blocked from creating
-- new survey responses.

-- Drop the restrictive policies introduced in script 007
DROP POLICY IF EXISTS "Agents can submit survey responses" ON public.survey_responses;
DROP POLICY IF EXISTS "Agents can submit question responses" ON public.question_responses;

-- Re-create the original, permissive policies from script 002
CREATE POLICY "Anyone can submit survey responses" ON public.survey_responses
  FOR INSERT WITH CHECK (true);

CREATE POLICY "Anyone can submit question responses" ON public.question_responses
  FOR INSERT WITH CHECK (true);
