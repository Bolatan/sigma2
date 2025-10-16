-- This script adds an RLS policy to allow agents to view company-survey assignments.

-- 1. Drop existing policy to ensure a clean slate
DROP POLICY IF EXISTS "Agents can view company survey links" ON public.company_surveys;

-- 2. Create policy for Agents
-- Agents should be able to see company-survey associations only for surveys they are assigned to.
CREATE POLICY "Agents can view company survey links"
    ON public.company_surveys FOR SELECT
    TO authenticated
    USING (
        (SELECT role FROM public.profiles WHERE id = auth.uid()) = 'agent'
        AND (
            EXISTS (
                SELECT 1
                FROM public.surveys s
                WHERE s.id = company_surveys.survey_id AND s.agent_id = auth.uid()
            )
        )
    );