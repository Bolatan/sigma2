-- This script adds RLS policies to allow admins to manage teams and team members.

-- RLS Policies for teams
CREATE POLICY "Admins can manage all teams" ON public.teams
  FOR ALL
  USING (public.get_my_role() = 'admin')
  WITH CHECK (public.get_my_role() = 'admin');

-- RLS Policies for team_members
CREATE POLICY "Admins can manage all team members" ON public.team_members
  FOR ALL
  USING (public.get_my_role() = 'admin')
  WITH CHECK (public.get_my_role() = 'admin');
