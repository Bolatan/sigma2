DROP FUNCTION IF EXISTS get_surveys_for_user();
DROP FUNCTION IF EXISTS get_surveys_for_agent(uuid);

CREATE OR REPLACE FUNCTION get_surveys_for_user()
RETURNS TABLE(
    survey_id uuid,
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
SET search_path = public
AS $$
BEGIN
    RETURN QUERY
    SELECT
        s.id as survey_id,
        s.title,
        s.description,
        s.status,
        s.created_at,
        s.team_id,
        COALESCE(q.question_count, 0) as question_count,
        COALESCE(r.response_count, 0) as response_count,
        COALESCE(c.companies, '[]'::jsonb) as companies
    FROM
        public.surveys s
    LEFT JOIN LATERAL (
        SELECT count(*) as question_count
        FROM public.questions
        WHERE public.questions.survey_id = s.id
    ) q ON true
    LEFT JOIN LATERAL (
        SELECT count(*) as response_count
        FROM public.survey_responses
        WHERE public.survey_responses.survey_id = s.id
    ) r ON true
    LEFT JOIN LATERAL (
        SELECT jsonb_agg(jsonb_build_object('id', co.id, 'name', co.name)) as companies
        FROM company_surveys cs
        JOIN companies co ON cs.company_id = co.id
        WHERE cs.survey_id = s.id
    ) c ON true
    ORDER BY s.created_at DESC;
END;
$$ LANGUAGE plpgsql STABLE;

CREATE OR REPLACE FUNCTION get_surveys_for_agent(agent_id_param uuid)
RETURNS TABLE(
    survey_id uuid,
    title text,
    description text,
    status survey_status,
    created_at timestamp with time zone,
    team_id uuid,
    question_count bigint,
    response_count bigint,
    companies jsonb
) AS $$
BEGIN
    RETURN QUERY
    SELECT
        s.id as survey_id,
        s.title,
        s.description,
        s.status,
        s.created_at,
        s.team_id,
        (SELECT count(*) FROM questions WHERE questions.survey_id = s.id) as question_count,
        (SELECT count(*) FROM survey_responses WHERE survey_responses.survey_id = s.id) as response_count,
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