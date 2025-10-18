-- Enable RLS for the tables if not already enabled
ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.surveys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.survey_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_responses ENABLE ROW LEVEL SECURITY;

-- Drop existing policies to avoid conflicts
DROP POLICY IF EXISTS "Allow client to view their own company" ON public.companies;
DROP POLICY IF EXISTS "Allow client to view their own company's surveys" ON public.surveys;
DROP POLICY IF EXISTS "Allow client to view responses for their own company's surveys" ON public.survey_responses;
DROP POLICY IF EXISTS "Allow client to view question responses for their own company's surveys" ON public.question_responses;

-- Helper function to get the company_id for the current user
CREATE OR REPLACE FUNCTION get_my_company_id()
RETURNS UUID AS $$
BEGIN
  RETURN (SELECT company_id FROM public.profiles WHERE id = auth.uid());
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Policy for companies table
CREATE POLICY "Allow client to view their own company"
ON public.companies
FOR SELECT
TO authenticated
USING (id = get_my_company_id());

-- Policy for surveys table
CREATE POLICY "Allow client to view their own company's surveys"
ON public.surveys
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM company_surveys cs
    WHERE cs.survey_id = surveys.id
    AND cs.company_id = get_my_company_id()
  )
);

-- Policy for survey_responses table
CREATE POLICY "Allow client to view responses for their own company's surveys"
ON public.survey_responses
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM surveys s
    WHERE s.id = survey_responses.survey_id
    -- The policy on `surveys` will be implicitly applied here,
    -- so we don't need to re-check the company_id.
  )
);

-- Policy for question_responses table
CREATE POLICY "Allow client to view question responses for their own company's surveys"
ON public.question_responses
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM survey_responses sr
    WHERE sr.id = question_responses.survey_response_id
    -- The policy on `survey_responses` will be implicitly applied here.
  )
);