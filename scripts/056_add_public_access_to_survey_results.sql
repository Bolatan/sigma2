-- This script adds RLS policies to allow public read-only access to survey
-- results (i.e., survey_responses and question_responses) for active surveys.

-- Enable RLS on the tables if not already enabled
ALTER TABLE public.survey_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_responses ENABLE ROW LEVEL SECURITY;

-- Drop old policies if they exist to avoid conflicts
DROP POLICY IF EXISTS "Allow public read access to survey responses" ON public.survey_responses;
DROP POLICY IF EXISTS "Allow public read access to question responses" ON public.question_responses;

-- RLS policy for survey_responses
-- Allows public access to responses of active surveys
CREATE POLICY "Allow public read access to survey responses"
    ON public.survey_responses FOR SELECT
    USING (
        EXISTS (
            SELECT 1
            FROM public.surveys
            WHERE surveys.id = survey_responses.survey_id
            AND surveys.status = 'active'
        )
    );

-- RLS policy for question_responses
-- Allows public access to question responses of active surveys
CREATE POLICY "Allow public read access to question responses"
    ON public.question_responses FOR SELECT
    USING (
        EXISTS (
            SELECT 1
            FROM public.survey_responses
            JOIN public.surveys ON surveys.id = survey_responses.survey_id
            WHERE survey_responses.id = question_responses.response_id
            AND surveys.status = 'active'
        )
    );