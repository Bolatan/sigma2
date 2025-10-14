-- This script fixes the RLS policy for surveys to allow clients to view
-- surveys assigned to their company via the company_surveys table.

-- Drop the existing consolidated policy
DROP POLICY IF EXISTS "Allow unified read access to surveys" ON public.surveys;

-- Recreate the policy with the corrected logic for company access
CREATE POLICY "Allow unified read access to surveys" ON public.surveys FOR SELECT USING (
  -- Public can see active surveys
  status = 'active' OR
  -- Authenticated users have broader access
  (auth.role() = 'authenticated' AND (
    -- Admins can see everything
    (SELECT role FROM public.profiles WHERE id = auth.uid()) = 'admin' OR
    -- Creators can see their own surveys
    created_by = auth.uid() OR
    -- Agents can see their assigned surveys
    agent_id = auth.uid() OR
    -- Users can see surveys assigned to their company (original logic, direct link)
    company_id IN (SELECT p.company_id FROM public.profiles p WHERE p.id = auth.uid() AND p.company_id IS NOT NULL) OR
    -- Users can see surveys assigned to their company via the company_surveys table (new logic)
    EXISTS (
        SELECT 1
        FROM public.company_surveys cs
        JOIN public.profiles p ON cs.company_id = p.company_id
        WHERE p.id = auth.uid() AND cs.survey_id = surveys.id
    ) OR
    -- Users can see surveys assigned to their teams
    EXISTS (SELECT 1 FROM public.team_members tm WHERE tm.team_id = surveys.team_id AND tm.user_id = auth.uid()) OR
    -- Clients can see surveys assigned to them directly
    EXISTS (SELECT 1 FROM public.survey_clients sc WHERE sc.survey_id = surveys.id AND sc.client_id = auth.uid())
  ))
);