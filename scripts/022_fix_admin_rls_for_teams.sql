-- This script adds RLS policies to allow admins to manage teams and team members.
-- It uses a direct check on the profiles table instead of the get_my_role() function
-- to avoid potential issues with function calls within RLS policies.

-- RLS Policies for teams
CREATE POLICY "Admins can manage all teams" ON public.teams
  FOR ALL
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin'))
  WITH CHECK (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin'));

-- RLS Policies for team_members
CREATE POLICY "Admins can manage all team members" ON public.team_members
  FOR ALL
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin'))
  WITH CHECK (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin'));
