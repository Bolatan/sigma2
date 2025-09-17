-- This script fixes the infinite recursion issue in the RLS policies for the team_members table.
-- It introduces a SECURITY DEFINER function to check team roles without causing recursion.

-- Function to get the role of the currently authenticated user for a specific team
CREATE OR REPLACE FUNCTION public.get_my_team_role(p_team_id UUID)
RETURNS team_role
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role team_role;
BEGIN
  -- Bypasses RLS because of SECURITY DEFINER
  SELECT role INTO v_role
  FROM public.team_members
  WHERE user_id = auth.uid() AND team_id = p_team_id;

  RETURN v_role;
END;
$$;

-- Drop the old, recursive policies
DROP POLICY IF EXISTS "Users can view members of their own teams" ON public.team_members;
DROP POLICY IF EXISTS "Team owners can add members" ON public.team_members;
DROP POLICY IF EXISTS "Team owners and editors can update member roles" ON public.team_members;
DROP POLICY IF EXISTS "Team owners can remove members" ON public.team_members;

-- Recreate the policies with a non-recursive check using the helper function
CREATE POLICY "Users can view members of their own teams" ON public.team_members
  FOR SELECT USING (public.get_my_team_role(team_id) IS NOT NULL);

CREATE POLICY "Team owners can add members" ON public.team_members
  FOR INSERT WITH CHECK (public.get_my_team_role(team_id) = 'owner');

CREATE POLICY "Team owners and editors can update member roles" ON public.team_members
  FOR UPDATE USING (public.get_my_team_role(team_id) IN ('owner', 'editor'));

CREATE POLICY "Team owners can remove members" ON public.team_members
  FOR DELETE USING (public.get_my_team_role(team_id) = 'owner');
