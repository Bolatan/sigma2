-- Enable RLS on new tables
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.survey_clients ENABLE ROW LEVEL SECURITY;

-- Drop old policy for clients viewing surveys
DROP POLICY IF EXISTS "Clients can view assigned surveys" ON public.surveys;

-- Update RLS policy for clients to view surveys assigned to them
CREATE POLICY "Clients can view assigned surveys" ON public.surveys
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.survey_clients sc
      WHERE sc.survey_id = surveys.id AND sc.client_id = auth.uid()
    )
  );

-- Drop old policies for submitting responses
DROP POLICY IF EXISTS "Anyone can submit survey responses" ON public.survey_responses;
DROP POLICY IF EXISTS "Anyone can submit question responses" ON public.question_responses;

-- Add RLS policies to allow only agents to submit responses
CREATE POLICY "Agents can submit survey responses" ON public.survey_responses
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role = 'agent'
    )
  );

CREATE POLICY "Agents can submit question responses" ON public.question_responses
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role = 'agent'
    )
  );

-- RLS Policies for projects
CREATE POLICY "Admins can manage projects" ON public.projects
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
  );

CREATE POLICY "Authenticated users can view projects" ON public.projects
  FOR SELECT USING (auth.role() = 'authenticated');

-- RLS Policies for companies
CREATE POLICY "Admins can manage companies" ON public.companies
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
  );

CREATE POLICY "Users can view their own company" ON public.companies
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.company_id = companies.id AND profiles.id = auth.uid()
    )
  );

-- RLS Policies for survey_clients
CREATE POLICY "Admins can manage survey assignments" ON public.survey_clients
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
  );

CREATE POLICY "Clients can view their own survey assignments" ON public.survey_clients
  FOR SELECT USING (client_id = auth.uid());
