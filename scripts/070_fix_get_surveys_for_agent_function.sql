CREATE OR REPLACE FUNCTION get_surveys_for_agent(agent_id_param uuid)
RETURNS TABLE(
    id uuid,
    title text,
    description text,
    status survey_status,
    created_at timestamp with time zone,
    team_id uuid,
    question_count bigint,
    response_count bigint,
    companies jsonb
)
SECURITY INVOKER
AS $$
BEGIN
    RETURN QUERY
    SELECT
        s.id,
        s.title,
        s.description,
        s.status,
        s.created_at,
        s.team_id,
        (SELECT count(*) FROM questions WHERE survey_id = s.id) as question_count,
        (SELECT count(*) FROM survey_responses WHERE survey_id = s.id) as response_count,
        COALESCE((SELECT jsonb_agg(jsonb_build_object('id', co.id, 'name', co.name))
         FROM company_surveys cs
         JOIN companies co ON cs.company_id = co.id
         WHERE cs.survey_id = s.id), '[]'::jsonb) as companies
    FROM
        surveys s
    WHERE
        s.agent_id = agent_id_param;
END;
$$ LANGUAGE plpgsql;