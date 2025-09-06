-- This script fixes recursive RLS policies for admins and agents
-- by using the get_my_role() helper function.

-- Fixes from scripts/002_create_surveys_schema.sql
ALTER POLICY "Admins can view all surveys" ON public.surveys
  USING (public.get_my_role() = 'admin');

ALTER POLICY "Admins can manage all questions" ON public.questions
  USING (public.get_my_role() = 'admin');

-- Fixes from scripts/007_update_rls_policies.sql
ALTER POLICY "Agents can submit survey responses" ON public.survey_responses
  WITH CHECK (public.get_my_role() = 'agent');

ALTER POLICY "Agents can submit question responses" ON public.question_responses
  WITH CHECK (public.get_my_role() = 'agent');

ALTER POLICY "Admins can manage projects" ON public.projects
  USING (public.get_my_role() = 'admin');

ALTER POLICY "Admins can manage companies" ON public.companies
  USING (public.get_my_role() = 'admin');

ALTER POLICY "Admins can manage survey assignments" ON public.survey_clients
  USING (public.get_my_role() = 'admin');
