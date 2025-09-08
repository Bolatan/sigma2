-- This script fixes a bug where the admin dashboard fails to load
-- because the get_dashboard_stats function cannot access survey responses.
-- It adds RLS policies to allow admins to view all survey_responses
-- and question_responses, which is necessary for stats calculation.

-- RLS Policies for survey_responses
CREATE POLICY "Admins can view all survey responses" ON public.survey_responses
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- RLS Policies for question_responses
CREATE POLICY "Admins can view all question responses" ON public.question_responses
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );
