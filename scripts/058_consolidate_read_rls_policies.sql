-- This script consolidates all read (SELECT) RLS policies for surveys, questions,
-- survey_responses, and question_responses into a single policy per table.
-- This is to resolve conflicts and errors caused by multiple, overlapping policies.

-- == Drop ALL existing SELECT and ALL policies on these tables ==

-- surveys
DROP POLICY IF EXISTS "Users can view their own surveys" ON public.surveys;
DROP POLICY IF EXISTS "Clients can view assigned surveys" ON public.surveys;
DROP POLICY IF EXISTS "Admins can view all surveys" ON public.surveys;
DROP POLICY IF EXISTS "Agents can view assigned surveys" ON public.surveys;
DROP POLICY IF EXISTS "Users can view surveys they created" ON public.surveys;
DROP POLICY IF EXISTS "Users can view company surveys" ON public.surveys;
DROP POLICY IF EXISTS "Users can view team surveys" ON public.surveys;
DROP POLICY IF EXISTS "Clients can view their surveys" ON public.surveys;
DROP POLICY IF EXISTS "Allow public access to all surveys" ON public.surveys;
DROP POLICY IF EXISTS "Allow public access to active surveys" ON public.surveys;

-- questions
-- The "manage" policies are FOR ALL, so they grant SELECT. They must be dropped.
DROP POLICY IF EXISTS "Users can manage questions for their surveys" ON public.questions;
DROP POLICY IF EXISTS "Admins can manage all questions" ON public.questions;
DROP POLICY IF EXISTS "Allow public read access to questions of active surveys" ON public.questions;

-- survey_responses
DROP POLICY IF EXISTS "Survey creators can view responses" ON public.survey_responses;
DROP POLICY IF EXISTS "Allow public read access to survey responses" ON public.survey_responses;

-- question_responses
DROP POLICY IF EXISTS "Survey creators can view question responses" ON public.question_responses;
DROP POLICY IF EXISTS "Allow public read access to question responses" ON public.question_responses;


-- == Recreate non-SELECT policies for 'questions' ==

-- Recreate write/delete permissions for survey creators and admins on the 'questions' table.
CREATE POLICY "Users can manage questions for their surveys (non-read)"
  ON public.questions FOR INSERT, UPDATE, DELETE
  USING (EXISTS (SELECT 1 FROM public.surveys WHERE id = questions.survey_id AND created_by = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.surveys WHERE id = questions.survey_id AND created_by = auth.uid()));

CREATE POLICY "Admins can manage all questions (non-read)"
  ON public.questions FOR INSERT, UPDATE, DELETE
  USING ((SELECT role FROM public.profiles WHERE id = auth.uid()) = 'admin');


-- == Create new consolidated SELECT policies ==

-- surveys table
CREATE POLICY "Allow unified read access to surveys" ON public.surveys FOR SELECT USING (
  -- Public can see active surveys
  status = 'active' OR
  -- Authenticated users have broader access
  (auth.role() = 'authenticated' AND (
    (SELECT role FROM public.profiles WHERE id = auth.uid()) = 'admin' OR
    created_by = auth.uid() OR
    agent_id = auth.uid() OR
    company_id IN (SELECT p.company_id FROM public.profiles p WHERE p.id = auth.uid() AND p.company_id IS NOT NULL) OR
    EXISTS (SELECT 1 FROM public.team_members tm WHERE tm.team_id = surveys.team_id AND tm.user_id = auth.uid()) OR
    EXISTS (SELECT 1 FROM public.survey_clients sc WHERE sc.survey_id = surveys.id AND sc.client_id = auth.uid())
  ))
);

-- questions table
CREATE POLICY "Allow unified read access to questions" ON public.questions FOR SELECT USING (
  -- Public can see questions of active surveys
  EXISTS (SELECT 1 FROM public.surveys s WHERE s.id = questions.survey_id AND s.status = 'active') OR
  -- Authenticated users (admins or creators) can see questions
  (auth.role() = 'authenticated' AND (
    (SELECT role FROM public.profiles WHERE id = auth.uid()) = 'admin' OR
    EXISTS (SELECT 1 FROM public.surveys s WHERE s.id = questions.survey_id AND s.created_by = auth.uid())
  ))
);

-- survey_responses table
CREATE POLICY "Allow unified read access to survey responses" ON public.survey_responses FOR SELECT USING (
  -- Public can see responses of active surveys
  EXISTS (SELECT 1 FROM public.surveys s WHERE s.id = survey_responses.survey_id AND s.status = 'active') OR
  -- Authenticated users (admins or creators) can see responses
  (auth.role() = 'authenticated' AND (
    (SELECT role FROM public.profiles WHERE id = auth.uid()) = 'admin' OR
    EXISTS (SELECT 1 FROM public.surveys s WHERE s.id = survey_responses.survey_id AND s.created_by = auth.uid())
  ))
);

-- question_responses table
CREATE POLICY "Allow unified read access to question responses" ON public.question_responses FOR SELECT USING (
  -- Public can see responses of active surveys
  EXISTS (
    SELECT 1 FROM public.surveys s
    JOIN public.survey_responses sr ON s.id = sr.survey_id
    WHERE sr.id = question_responses.survey_response_id AND s.status = 'active'
  ) OR
  -- Authenticated users (admins or creators) can see responses
  (auth.role() = 'authenticated' AND (
    (SELECT role FROM public.profiles WHERE id = auth.uid()) = 'admin' OR
    EXISTS (
      SELECT 1 FROM public.surveys s
      JOIN public.survey_responses sr ON s.id = sr.survey_id
      WHERE sr.id = question_responses.survey_response_id AND s.created_by = auth.uid()
    )
  ))
);