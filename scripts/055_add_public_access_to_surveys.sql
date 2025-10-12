-- Grant public read-only access to surveys and related tables

-- Enable RLS on all relevant tables if not already enabled
ALTER TABLE public.surveys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.survey_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_responses ENABLE ROW LEVEL SECURITY;

-- Drop existing public access policies to avoid conflicts
DROP POLICY IF EXISTS "Allow public access to all surveys" ON public.surveys;
DROP POLICY IF EXISTS "Allow public access to all questions" ON public.questions;
DROP POLICY IF EXISTS "Allow public access to all survey_responses" ON public.survey_responses;
DROP POLICY IF EXISTS "Allow public access to all question_responses" ON public.question_responses;

-- Create new policies to allow public read-only access
CREATE POLICY "Allow public access to all surveys"
    ON public.surveys FOR SELECT
    USING (true);

CREATE POLICY "Allow public access to all questions"
    ON public.questions FOR SELECT
    USING (true);

CREATE POLICY "Allow public access to all survey_responses"
    ON public.survey_responses FOR SELECT
    USING (true);

CREATE POLICY "Allow public access to all question_responses"
    ON public.question_responses FOR SELECT
    USING (true);