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
    -- Fetch the user's role and company_id from their profile
    SELECT role, company_id INTO user_role, user_company_id
    FROM public.profiles
    WHERE id = user_id_param;

    -- If user has no profile/role, return no surveys
    IF user_role IS NULL THEN
        RETURN;
    END IF;

    RETURN QUERY
    SELECT
        s.id,
        s.title,
        s.description,
        s.status,
        s.created_at,
        s.team_id,
        (SELECT count(*) FROM questions WHERE survey_id = s.id) as question_count,
        (SELECT count(*) FROM survey_responses WHERE survey_id = s.id) as response_count
    FROM
        surveys s
    WHERE
        -- Admins can see everything
        (user_role = 'admin')
    OR
        -- Agents can only see surveys assigned to them
        (user_role = 'agent' AND s.agent_id = user_id_param)
    OR
        -- Other roles (clients) have their own rules
        (
            user_role NOT IN ('admin', 'agent') AND (
                s.created_by = user_id_param
                OR (s.company_id IS NOT NULL AND s.company_id = user_company_id)
                OR EXISTS (
                    SELECT 1
                    FROM public.team_members tm
                    WHERE tm.team_id = s.team_id AND tm.user_id = user_id_param
                )
                OR EXISTS (
                    SELECT 1 FROM public.survey_clients sc
                    WHERE sc.survey_id = s.id AND sc.client_id = user_id_param
                )
            )
        );
END;
$$ LANGUAGE plpgsql;