-- Enable RLS on the surveys table
ALTER TABLE public.surveys ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist, to ensure a clean slate
DROP POLICY IF EXISTS "Admins can view all surveys" ON public.surveys;
DROP POLICY IF EXISTS "Agents can view assigned surveys" ON public.surveys;
DROP POLICY IF EXISTS "Users can view surveys they created" ON public.surveys;
DROP POLICY IF EXISTS "Users can view company surveys" ON public.surveys;
DROP POLICY IF EXISTS "Users can view team surveys" ON public.surveys;
DROP POLICY IF EXISTS "Clients can view their surveys" ON public.surveys;

-- RLS Policies for the 'surveys' table

-- 1. Admin policy: Admins can see all surveys.
CREATE POLICY "Admins can view all surveys"
    ON public.surveys FOR SELECT
    TO authenticated
    USING (
        (SELECT role FROM public.profiles WHERE id = auth.uid()) = 'admin'
    );

-- 2. Agent policy: Agents can see surveys assigned to them.
CREATE POLICY "Agents can view assigned surveys"
    ON public.surveys FOR SELECT
    TO authenticated
    USING (
        (SELECT role FROM public.profiles WHERE id = auth.uid()) = 'agent'
        AND agent_id = auth.uid()
    );

-- 3. Creator policy: Users can see surveys they created.
CREATE POLICY "Users can view surveys they created"
    ON public.surveys FOR SELECT
    TO authenticated
    USING (created_by = auth.uid());

-- 4. Company policy: Users can see surveys assigned to their company.
CREATE POLICY "Users can view company surveys"
    ON public.surveys FOR SELECT
    TO authenticated
    USING (
        company_id IN (
            SELECT company_id FROM public.profiles
            WHERE id = auth.uid() AND company_id IS NOT NULL
        )
    );

-- 5. Team policy: Users can see surveys assigned to their teams.
CREATE POLICY "Users can view team surveys"
    ON public.surveys FOR SELECT
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.team_members
            WHERE team_members.team_id = surveys.team_id
              AND team_members.user_id = auth.uid()
        )
    );

-- 6. Client policy: Users can see surveys where they are designated as clients.
CREATE POLICY "Clients can view their surveys"
    ON public.surveys FOR SELECT
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.survey_clients
            WHERE survey_clients.survey_id = surveys.id
              AND survey_clients.client_id = auth.uid()
        )
    );

-- Recommended indexes for optimal RLS policy performance
CREATE INDEX IF NOT EXISTS idx_surveys_agent_id ON public.surveys(agent_id) WHERE agent_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_surveys_created_by ON public.surveys(created_by);
CREATE INDEX IF NOT EXISTS idx_surveys_company_id ON public.surveys(company_id) WHERE company_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_surveys_team_id ON public.surveys(team_id) WHERE team_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_team_members_user_id ON public.team_members(user_id);
CREATE INDEX IF NOT EXISTS idx_survey_clients_client_id ON public.survey_clients(client_id);
CREATE INDEX IF NOT EXISTS idx_profiles_user_id ON public.profiles(id);
CREATE INDEX IF NOT EXISTS idx_profiles_company_id ON public.profiles(company_id) WHERE company_id IS NOT NULL;