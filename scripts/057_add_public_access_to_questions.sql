-- This script adds an RLS policy to allow public read-only access to the
-- questions of active surveys.

-- Drop the policy if it exists to avoid conflicts
DROP POLICY IF EXISTS "Allow public read access to questions of active surveys" ON public.questions;

-- RLS policy for questions
-- Allows public access to questions of active surveys
CREATE POLICY "Allow public read access to questions of active surveys"
    ON public.questions FOR SELECT
    USING (
        EXISTS (
            SELECT 1
            FROM public.surveys
            WHERE surveys.id = questions.survey_id
            AND surveys.status = 'active'
        )
    );