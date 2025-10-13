-- Grant public read-only access to surveys and related tables

-- Enable RLS on all relevant tables if not already enabled
ALTER TABLE public.surveys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.survey_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_responses ENABLE ROW LEVEL SECURITY;

-- Drop existing public access policies to avoid conflicts
DROP POLICY IF EXISTS "Allow public access to all surveys" ON public.surveys;
DROP POLICY IF EXISTS "Allow public access to active surveys" ON public.surveys;

-- Create a new policy to allow public read-only access to active surveys
CREATE POLICY "Allow public access to active surveys"
    ON public.surveys FOR SELECT
    USING (status = 'active');
