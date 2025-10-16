-- This script fixes the infinite recursion in the RLS policy for the "surveys" table.
-- The recursion occurs when an agent views surveys, causing a circular check between
-- the "surveys" and "company_surveys" tables.
--
-- The fix is to ensure the EXISTS clause that checks "company_surveys" only runs
-- for users with the 'client' role, as agents have a separate, direct access rule.

-- Drop the existing problematic policy
DROP POLICY IF EXISTS "Allow unified read access to surveys" ON public.surveys;

-- Recreate the policy with the corrected, non-recursive logic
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
    -- Clients can see surveys assigned to their company (this is the modified part)
    (
        (SELECT role FROM public.profiles WHERE id = auth.uid()) = 'client' AND
        EXISTS (
            SELECT 1
            FROM public.company_surveys cs
            WHERE cs.survey_id = surveys.id AND cs.company_id = (SELECT p.company_id FROM public.profiles p WHERE p.id = auth.uid())
        )
    ) OR
    -- Users can see surveys assigned to their teams
    EXISTS (SELECT 1 FROM public.team_members tm WHERE tm.team_id = surveys.team_id AND tm.user_id = auth.uid()) OR
    -- Clients can see surveys assigned to them directly
    EXISTS (SELECT 1 FROM public.survey_clients sc WHERE sc.survey_id = surveys.id AND sc.client_id = auth.uid())
  ))
);