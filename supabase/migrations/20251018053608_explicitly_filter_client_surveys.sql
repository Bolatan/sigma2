-- This migration updates the get_surveys_for_client function to explicitly
-- filter surveys by the client's company, removing reliance on RLS for primary filtering.
-- This is a more robust fix for the data leak where clients could see all surveys.

CREATE OR REPLACE FUNCTION get_surveys_for_client()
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
DECLARE
    client_company_id uuid;
BEGIN
    -- Get the company ID for the currently authenticated client user
    client_company_id := (SELECT company_id FROM public.profiles WHERE id = auth.uid());

    -- If the user doesn't have a company_id, or is not a client, return no surveys.
    IF client_company_id IS NULL OR (get_my_role() <> 'client'::text) THEN
        RETURN;
    END IF;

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
        -- This subquery now filters to only include the client's own company
        COALESCE(c.companies, '[]'::jsonb) as companies
    FROM
        -- Explicitly join to only get surveys for the client's company
        public.company_surveys cs
    JOIN
        public.surveys s ON s.id = cs.survey_id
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
        -- Filter the aggregated companies to only the one matching the client's company_id
        SELECT jsonb_agg(jsonb_build_object('id', co.id, 'name', co.name)) as companies
        FROM company_surveys c_s
        JOIN companies co ON c_s.company_id = co.id
        WHERE c_s.survey_id = s.id AND c_s.company_id = client_company_id
    ) c ON true
    WHERE
        cs.company_id = client_company_id
    ORDER BY s.created_at DESC;
END;
$$ LANGUAGE plpgsql STABLE;

-- Grant execute permission to the authenticated role
GRANT EXECUTE ON FUNCTION get_surveys_for_client() TO authenticated;