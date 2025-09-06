-- Create teams table
CREATE TABLE IF NOT EXISTS public.teams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  created_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create enum for team roles
CREATE TYPE team_role AS ENUM ('owner', 'editor', 'viewer');

-- Create team_members table
CREATE TABLE IF NOT EXISTS public.team_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id UUID NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role team_role NOT NULL DEFAULT 'viewer',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE (team_id, user_id)
);

-- Add team_id to surveys table
ALTER TABLE public.surveys ADD COLUMN team_id UUID REFERENCES public.teams(id) ON DELETE SET NULL;

-- Create indexes for new tables and columns
CREATE INDEX idx_teams_created_by ON public.teams(created_by);
CREATE INDEX idx_team_members_team_id ON public.team_members(team_id);
CREATE INDEX idx_team_members_user_id ON public.team_members(user_id);
CREATE INDEX idx_surveys_team_id ON public.surveys(team_id);

-- Enable RLS for new tables
ALTER TABLE public.teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_members ENABLE ROW LEVEL SECURITY;

-- RLS Policies for teams
CREATE POLICY "Users can view teams they are a member of" ON public.teams
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.team_members
      WHERE team_id = teams.id AND user_id = auth.uid()
    )
  );

CREATE POLICY "Users can create teams" ON public.teams
  FOR INSERT WITH CHECK (created_by = auth.uid());

CREATE POLICY "Team owners can update teams" ON public.teams
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.team_members
      WHERE team_id = teams.id AND user_id = auth.uid() AND role = 'owner'
    )
  );

CREATE POLICY "Team owners can delete teams" ON public.teams
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM public.team_members
      WHERE team_id = teams.id AND user_id = auth.uid() AND role = 'owner'
    )
  );

-- RLS Policies for team_members
CREATE POLICY "Users can view members of their own teams" ON public.team_members
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.team_members
      WHERE team_id = team_members.team_id AND user_id = auth.uid()
    )
  );

CREATE POLICY "Team owners can add members" ON public.team_members
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.team_members
      WHERE team_id = team_members.team_id AND user_id = auth.uid() AND role = 'owner'
    )
  );

CREATE POLICY "Team owners and editors can update member roles" ON public.team_members
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.team_members
      WHERE team_id = team_members.team_id AND user_id = auth.uid() AND role IN ('owner', 'editor')
    )
  );

CREATE POLICY "Team owners can remove members" ON public.team_members
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM public.team_members
      WHERE team_id = team_members.team_id AND user_id = auth.uid() AND role = 'owner'
    )
  );

-- Update RLS policies for surveys
-- First, drop the old policies
DROP POLICY "Users can view their own surveys" ON public.surveys;
DROP POLICY "Users can update their own surveys" ON public.surveys;
DROP POLICY "Users can delete their own surveys" ON public.surveys;

-- Create new policies that check for team membership
CREATE POLICY "Team members can view surveys" ON public.surveys
  FOR SELECT USING (
    created_by = auth.uid() OR
    (
      team_id IS NOT NULL AND
      EXISTS (
        SELECT 1 FROM public.team_members
        WHERE team_id = surveys.team_id AND user_id = auth.uid()
      )
    )
  );

CREATE POLICY "Team owners and editors can update surveys" ON public.surveys
  FOR UPDATE USING (
    created_by = auth.uid() OR
    (
      team_id IS NOT NULL AND
      EXISTS (
        SELECT 1 FROM public.team_members
        WHERE team_id = surveys.team_id AND user_id = auth.uid() AND role IN ('owner', 'editor')
      )
    )
  );

CREATE POLICY "Team owners can delete surveys" ON public.surveys
  FOR DELETE USING (
    created_by = auth.uid() OR
    (
      team_id IS NOT NULL AND
      EXISTS (
        SELECT 1 FROM public.team_members
        WHERE team_id = surveys.team_id AND user_id = auth.uid() AND role = 'owner'
      )
    )
  );
