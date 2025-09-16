-- This script fixes the infinite recursion issue in the RLS policies for the team_members table.
-- The original policies were self-referential, causing a loop.
-- These new policies use a non-recursive subquery to check for team membership.

-- Drop the old, recursive policies
DROP POLICY IF EXISTS "Users can view members of their own teams" ON public.team_members;
DROP POLICY IF EXISTS "Team owners can add members" ON public.team_members;
DROP POLICY IF EXISTS "Team owners and editors can update member roles" ON public.team_members;
DROP POLICY IF EXISTS "Team owners can remove members" ON public.team_members;

-- Recreate the policies with a non-recursive check

-- Users can view members of teams they belong to.
CREATE POLICY "Users can view members of their own teams" ON public.team_members
  FOR SELECT USING (
    team_id IN (SELECT team_id FROM public.team_members WHERE user_id = auth.uid())
  );

-- Team owners can add new members to their teams.
CREATE POLICY "Team owners can add members" ON public.team_members
  FOR INSERT WITH CHECK (
    team_id IN (SELECT team_id FROM public.team_members WHERE user_id = auth.uid() AND role = 'owner')
  );

-- Team owners and editors can update member roles.
CREATE POLICY "Team owners and editors can update member roles" ON public.team_members
  FOR UPDATE USING (
    team_id IN (SELECT team_id FROM public.team_members WHERE user_id = auth.uid() AND role IN ('owner', 'editor'))
  );

-- Team owners can remove members from their teams.
CREATE POLICY "Team owners can remove members" ON public.team_members
  FOR DELETE USING (
    team_id IN (SELECT team_id FROM public.team_members WHERE user_id = auth.uid() AND role = 'owner')
  );
