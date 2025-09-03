-- This script creates a function to calculate dashboard statistics.
-- It is designed to be called by an admin user to get an overview of platform usage.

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
                    WHEN (SELECT COUNT(*) FROM public.surveys WHERE status = 'completed' OR status = 'active') > 0 THEN
                        (
                            (SELECT COUNT(*) FROM public.surveys WHERE status = 'completed')::FLOAT /
                            (SELECT COUNT(*) FROM public.surveys WHERE status = 'completed' OR status = 'active')::FLOAT
                        ) * 100
                    ELSE
                        0
                END
        ) AS completion_rate;
END;
$$;
