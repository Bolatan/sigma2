-- This script removes the unnecessary Row Level Security (RLS) policies
-- for the 'service_role'. The 'service_role' in Supabase has super admin
-- privileges and bypasses all RLS policies by default.
--
-- The existence of these explicit policies for the service_role was causing
-- unexpected behavior and preventing the survey submission process from
-- completing successfully. Specifically, it caused the SELECT query after
-- an INSERT to fail, even though the INSERT itself was successful.
--
-- By removing these policies, we restore the default behavior of the
-- service_role, allowing it to operate without RLS restrictions.

DROP POLICY IF EXISTS "Service role can select surveys" ON public.surveys;
DROP POLICY IF EXISTS "Service role can manage survey submissions" ON public.survey_responses;
DROP POLICY IF EXISTS "Service role can manage question responses" ON public.question_responses;
