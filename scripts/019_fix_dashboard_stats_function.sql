-- This script fixes the get_dashboard_stats function to correctly calculate the completion rate.
-- The previous implementation was calculating the rate of completed surveys, not the rate of completed responses.
-- This version correctly calculates the completion rate based on the 'completed_at' timestamp in the 'survey_responses' table.

CREATE OR REPLACE FUNCTION public.get_dashboard_stats()
RETURNS TABLE(total_surveys BIGINT, active_users BIGINT, total_responses BIGINT, completion_rate FLOAT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    RETURN QUERY
    SELECT
        (SELECT COUNT(*) FROM public.surveys) AS total_surveys,
        (SELECT COUNT(*) FROM auth.users WHERE last_sign_in_at > now() - interval '30 days') AS active_users,
        (SELECT COUNT(*) FROM public.survey_responses) AS total_responses,
        (
            SELECT
                CASE
                    WHEN (SELECT COUNT(*) FROM public.survey_responses) > 0 THEN
                        (
                            (SELECT COUNT(*) FROM public.survey_responses WHERE completed_at IS NOT NULL)::FLOAT /
                            (SELECT COUNT(*) FROM public.survey_responses)::FLOAT
                        ) * 100
                    ELSE
                        0
                END
        ) AS completion_rate;
END;
$$;
