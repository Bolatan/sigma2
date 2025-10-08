-- Simplified function that relies on RLS policies for security.
-- The user_id_param is no longer used but is kept for client compatibility.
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
BEGIN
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
        public.surveys s;
END;
$$ LANGUAGE plpgsql;