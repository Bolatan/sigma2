-- This script fixes a recursive RLS issue for all user roles viewing company surveys.
-- It introduces a SECURITY DEFINER function to break the circular dependency
-- between the RLS policies of the `surveys` and `company_surveys` tables.

-- 1. Create a function to check if the current user is an agent for a specific survey.
-- Using SECURITY DEFINER allows this check to bypass the caller's RLS policies,
-- thus preventing the infinite recursion that was happening.
CREATE OR REPLACE FUNCTION public.is_agent_for_survey(p_survey_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1
    FROM public.surveys s
    WHERE s.id = p_survey_id AND s.agent_id = auth.uid()
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION public.is_agent_for_survey(UUID) TO authenticated;

-- 2. Drop all existing SELECT policies on company_surveys to ensure a clean slate.
DROP POLICY IF EXISTS "Admins can view all company survey links" ON public.company_surveys;
DROP POLICY IF EXISTS "Clients can view their own company survey links" ON public.company_surveys;
DROP POLICY IF EXISTS "Agents can view company survey links" ON public.company_surveys;

-- 3. Recreate policies for each role with non-recursive logic.

-- Admins can see all company-survey associations.
CREATE POLICY "Admins can view all company survey links"
    ON public.company_surveys FOR SELECT
    TO authenticated
    USING ((SELECT role FROM public.profiles WHERE id = auth.uid()) = 'admin');

-- Clients can see surveys linked to their own company, using the helper function to avoid recursion.
CREATE POLICY "Clients can view their own company survey links"
    ON public.company_surveys FOR SELECT
    TO authenticated
    USING (company_id = get_my_company_id());

-- Agents can see assignments for surveys they are assigned to, using the new helper function.
CREATE POLICY "Agents can view company survey links"
    ON public.company_surveys FOR SELECT
    TO authenticated
    USING (public.is_agent_for_survey(survey_id));