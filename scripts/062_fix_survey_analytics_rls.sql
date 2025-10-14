-- This migration fixes a bug where survey analytics were not visible
-- to any users because of missing RLS policies on the `survey_responses`
-- and `question_responses` tables.

-- These policies grant SELECT access to users based on the same
-- permissions they have on the parent `surveys` table.

-- Enable RLS on the tables if not already enabled
ALTER TABLE public.survey_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_responses ENABLE ROW LEVEL SECURITY;

-- Drop existing policies to ensure a clean slate, except for service_role policies
-- which are necessary for submissions to work correctly.
DROP POLICY IF EXISTS "Allow authenticated users to view survey responses" ON public.survey_responses;
DROP POLICY IF EXISTS "Allow authenticated users to view question responses" ON public.question_responses;
DROP POLICY IF EXISTS "Admins can view all survey responses" ON public.survey_responses;
DROP POLICY IF EXISTS "Admins can view all question responses" ON public.question_responses;

-- RLS Policies for 'survey_responses'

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

-- RLS Policies for 'question_responses'

CREATE POLICY "Allow authenticated users to view question responses"
ON public.question_responses FOR SELECT
TO authenticated
USING (
  -- The user can see the question response if they can see the parent survey response
  EXISTS (
    SELECT 1
    FROM survey_responses sr
    WHERE sr.id = question_responses.survey_response_id
    AND EXISTS (
        SELECT 1
        FROM surveys s
        WHERE s.id = sr.survey_id
    )
  )
);