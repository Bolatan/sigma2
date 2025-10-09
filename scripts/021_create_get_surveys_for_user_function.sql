-- Simplified function that relies on RLS policies for security.
-- This function retrieves all surveys a user is authorized to see.
-- It contains explicit, role-based authorization logic.
CREATE OR REPLACE FUNCTION get_surveys_for_user(user_id_param uuid)
RETURNS TABLE(
    id uuid,
    title text,
    description text,
    status survey_status,
    created_at timestamp with time zone,
    team_id uuid,
    question_count bigint,
    response_count bigint
) AS $$
DECLARE
    user_role TEXT;
    user_company_id UUID;
BEGIN
    -- Fetch the current user's role and company_id from their profile
    SELECT role, company_id INTO user_role, user_company_id FROM public.profiles WHERE id = user_id_param;

    -- Return the surveys that the user is authorized to view
    RETURN QUERY
    SELECT
        s.id,
        s.title,
        s.description,
        s.status,
        s.created_at,
        s.team_id,
        (SELECT count(*) FROM public.questions WHERE survey_id = s.id) as question_count,
        (SELECT count(*) FROM public.survey_responses WHERE survey_id = s.id) as response_count
    FROM
        public.surveys s
    WHERE
        -- Admins can see all surveys
        (user_role = 'admin') OR
        -- Agents can see surveys assigned to them
        (user_role = 'agent' AND s.agent_id = user_id_param) OR
        -- Other authenticated users have specific rules
        (
            user_role IS NOT NULL AND user_role NOT IN ('admin', 'agent') AND
            (
                -- Users can see surveys they created
                s.created_by = user_id_param OR
                -- Users can see surveys assigned to their company
                (s.company_id IS NOT NULL AND s.company_id = user_company_id) OR
                -- Users can see surveys assigned to their team
                EXISTS (
                    SELECT 1
                    FROM public.team_members tm
                    WHERE tm.team_id = s.team_id AND tm.user_id = user_id_param
                ) OR
                -- Users can see surveys where they are a client
                EXISTS (
                    SELECT 1
                    FROM public.survey_clients sc
                    WHERE sc.survey_id = s.id AND sc.client_id = user_id_param
                )
            )
        );
END;
$$ LANGUAGE plpgsql;