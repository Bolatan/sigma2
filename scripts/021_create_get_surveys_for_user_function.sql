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
BEGIN
    -- Get the role of the user from the profiles table
    SELECT role INTO user_role FROM public.profiles WHERE id = user_id_param;

    -- If the user is an agent, only return surveys assigned to them
    IF user_role = 'agent' THEN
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
            s.agent_id = user_id_param;
    ELSE
        -- For other roles, return surveys they created or are a team member of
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
            s.created_by = user_id_param
        OR
            s.team_id IN (SELECT tm.team_id FROM team_members tm WHERE tm.user_id = user_id_param);
    END IF;
END;
$$ LANGUAGE plpgsql;