-- This script adds RLS policies to allow agents to submit responses to surveys
-- they are assigned to. It does not grant them any other permissions.

-- survey_responses table
CREATE POLICY "Agents can submit responses to assigned surveys"
  ON public.survey_responses FOR INSERT
  WITH CHECK (
    (SELECT role FROM public.profiles WHERE id = auth.uid()) = 'agent' AND
    EXISTS (SELECT 1 FROM public.surveys WHERE id = survey_responses.survey_id AND agent_id = auth.uid())
  );

-- question_responses table
CREATE POLICY "Agents can submit question responses for their survey responses"
  ON public.question_responses FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.survey_responses
      WHERE id = question_responses.survey_response_id AND user_id = auth.uid()
    )
  );