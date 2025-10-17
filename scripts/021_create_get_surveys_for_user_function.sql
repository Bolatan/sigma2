-- Simplified get_surveys_for_user function that relies on RLS policies
-- All authorization logic is handled by Row Level Security policies on the surveys table
-- This follows the principle of separation of concerns

DROP FUNCTION IF EXISTS get_surveys_for_user();
CREATE OR REPLACE FUNCTION get_surveys_for_user()
RETURNS TABLE(
    id uuid,
    title text,
    description text,
    status survey_status,
    created_at timestamp with time zone,
    team_id uuid,
    question_count bigint,
    response_count bigint
)
SECURITY INVOKER  -- Run with caller's privileges to respect RLS
SET search_path = public
AS $$
DECLARE
    user_company_id uuid;
BEGIN
    -- Get the company_id of the current user
    SELECT company_id INTO user_company_id FROM public.profiles WHERE id = auth.uid();

    -- Return surveys based on the user's company
    RETURN QUERY
    SELECT
        s.id,
        s.title,
        s.description,
        s.status,
        s.created_at,
        s.team_id,
        COALESCE(q.question_count, 0) as question_count,
        COALESCE(r.response_count, 0) as response_count
    FROM
        public.surveys s
    JOIN
        public.company_surveys cs ON s.id = cs.survey_id
    -- Optimize counts with LATERAL joins
    LEFT JOIN LATERAL (
        SELECT count(*) as question_count
        FROM public.questions
        WHERE survey_id = s.id
    ) q ON true
    LEFT JOIN LATERAL (
        SELECT count(*) as response_count
        FROM public.survey_responses
        WHERE survey_id = s.id
    ) r ON true
    WHERE
        cs.company_id = user_company_id
    ORDER BY s.created_at DESC;
END;
$$ LANGUAGE plpgsql STABLE;

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION get_surveys_for_user() TO authenticated;