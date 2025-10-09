-- This script removes the RLS policies and functions related to survey visibility
-- that are now redundant because the logic has been consolidated into the
-- get_surveys_for_user() function.

-- 1. Drop the unified SELECT policies
DROP POLICY IF EXISTS "Users can only view surveys they have access to" ON public.surveys;
DROP POLICY IF EXISTS "Users can only view responses for surveys they have access to" ON public.survey_responses;
DROP POLICY IF EXISTS "Users can only view question responses for surveys they have access to" ON public.question_responses;

-- 2. Drop the security functions
DROP FUNCTION IF EXISTS public.can_view_question_response(p_question_response_id uuid);
DROP FUNCTION IF EXISTS public.can_view_survey_response(p_response_id uuid);
DROP FUNCTION IF EXISTS public.can_view_survey(p_survey_id uuid);