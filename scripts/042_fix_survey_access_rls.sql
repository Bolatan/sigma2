-- This script replaces multiple SELECT RLS policies on surveys and related tables
-- with a single, function-based policy to enforce stricter, role-based access control.

-- 1. Define the core security function for viewing surveys
CREATE OR REPLACE FUNCTION public.can_view_survey(p_survey_id uuid)
RETURNS boolean AS $$
DECLARE
    user_role TEXT;
    user_company_id UUID;
    survey_record RECORD;
BEGIN
    -- Fetch the user's role and company_id from their profile
    SELECT role::text, company_id INTO user_role, user_company_id FROM public.profiles WHERE id = auth.uid();

    -- If the user has no role, they can't view any surveys
    IF user_role IS NULL THEN
        RETURN false;
    END IF;

    -- Admins can view all surveys
    IF user_role = 'admin' THEN
        RETURN true;
    END IF;

    -- Fetch the survey record to check its properties
    SELECT * INTO survey_record FROM public.surveys WHERE id = p_survey_id;
    IF NOT FOUND THEN
        RETURN false; -- Survey does not exist
    END IF;

    -- If the user is an agent, they can only view surveys explicitly assigned to them
    IF user_role = 'agent' THEN
        RETURN survey_record.agent_id = auth.uid();
    END IF;

    -- For other roles (e.g., 'client'), apply their specific rules
    RETURN survey_record.created_by = auth.uid()
        OR (survey_record.company_id IS NOT NULL AND survey_record.company_id = user_company_id)
        OR EXISTS (
            SELECT 1
            FROM public.team_members tm
            WHERE tm.team_id = survey_record.team_id AND tm.user_id = auth.uid()
        )
        OR EXISTS (
            SELECT 1 FROM public.survey_clients sc
            WHERE sc.survey_id = p_survey_id AND sc.client_id = auth.uid()
        );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


-- 2. Define security functions for related tables that depend on survey access
CREATE OR REPLACE FUNCTION public.can_view_survey_response(p_response_id uuid)
RETURNS boolean AS $$
DECLARE
    v_survey_id UUID;
BEGIN
    SELECT survey_id INTO v_survey_id FROM public.survey_responses WHERE id = p_response_id;
    IF NOT FOUND THEN RETURN false; END IF;
    RETURN public.can_view_survey(v_survey_id);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.can_view_question_response(p_question_response_id uuid)
RETURNS boolean AS $$
DECLARE
    v_survey_id UUID;
BEGIN
    SELECT sr.survey_id INTO v_survey_id
    FROM public.question_responses qr
    JOIN public.survey_responses sr ON qr.response_id = sr.id
    WHERE qr.id = p_question_response_id;

    IF NOT FOUND THEN RETURN false; END IF;
    RETURN public.can_view_survey(v_survey_id);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


-- 3. Drop all existing SELECT policies on surveys, survey_responses, and question_responses
-- This is necessary to replace the additive 'OR' logic with our single-function logic.
DROP POLICY IF EXISTS "Clients can view assigned surveys" ON public.surveys;
DROP POLICY IF EXISTS "Admins can view all surveys" ON public.surveys;
DROP POLICY IF EXISTS "Clients can view surveys assigned to their company" ON public.surveys;
DROP POLICY IF EXISTS "Agents can view assigned surveys" ON public.surveys;
DROP POLICY IF EXISTS "Team members can view surveys" ON public.surveys;
DROP POLICY IF EXISTS "Service role can select surveys" ON public.surveys;
DROP POLICY IF EXISTS "Users can view responses for their surveys" ON public.survey_responses;
DROP POLICY IF EXISTS "Users can view question responses for their surveys" ON public.question_responses;


-- 4. Create new, unified SELECT policies using the security functions
CREATE POLICY "Users can only view surveys they have access to"
ON public.surveys
FOR SELECT
USING (public.can_view_survey(id));

CREATE POLICY "Users can only view responses for surveys they have access to"
ON public.survey_responses
FOR SELECT
USING (public.can_view_survey_response(id));

CREATE POLICY "Users can only view question responses for surveys they have access to"
ON public.question_responses
FOR SELECT
USING (public.can_view_question_response(id));