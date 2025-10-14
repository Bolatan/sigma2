CREATE OR REPLACE FUNCTION public.get_analytics_data(
    time_range_days INT,
    selected_survey_ids UUID[]
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_from_date TIMESTAMP;
    v_to_date TIMESTAMP;
    v_metrics JSONB;
    v_time_series JSONB;
    v_survey_comparison JSONB;
    v_result JSONB;
BEGIN
    v_to_date := NOW();
    v_from_date := v_to_date - (time_range_days || ' days')::interval;

    -- Calculate key metrics
    SELECT
        jsonb_build_object(
            'totalResponses', COUNT(*),
            'avgCompletionRate', (COUNT(CASE WHEN completed_at IS NOT NULL THEN 1 END)::FLOAT / NULLIF(COUNT(*), 0)) * 100,
            'avgResponseTime', AVG(EXTRACT(EPOCH FROM (completed_at - started_at))/60)
        )
    INTO
        v_metrics
    FROM
        public.survey_responses
    WHERE
        started_at >= v_from_date
        AND started_at <= v_to_date
        AND (selected_survey_ids IS NULL OR survey_id = ANY(selected_survey_ids));

    -- Generate time series data
    SELECT
        COALESCE(jsonb_agg(
            jsonb_build_object(
                'date', d.day::date,
                'responses', COALESCE(rs.response_count, 0),
                'completionRate', COALESCE(rs.completion_rate, 0),
                'avgTime', COALESCE(rs.avg_time, 0)
            ) ORDER BY d.day
        ), '[]'::jsonb)
    INTO
        v_time_series
    FROM
        generate_series(v_from_date, v_to_date, '1 day'::interval) d(day)
    LEFT JOIN (
        SELECT
            DATE_TRUNC('day', started_at) as day,
            COUNT(*) as response_count,
            (COUNT(CASE WHEN completed_at IS NOT NULL THEN 1 END)::FLOAT / NULLIF(COUNT(*), 0)) * 100 as completion_rate,
            AVG(EXTRACT(EPOCH FROM (completed_at - started_at))/60) as avg_time
        FROM
            public.survey_responses
        WHERE
            started_at >= v_from_date
            AND started_at <= v_to_date
            AND (selected_survey_ids IS NULL OR survey_id = ANY(selected_survey_ids))
        GROUP BY
            day
    ) rs ON rs.day = d.day;

    -- Generate survey comparison data
    WITH response_metrics AS (
        SELECT
            survey_id,
            COUNT(id) AS response_count,
            (COUNT(CASE WHEN completed_at IS NOT NULL THEN 1 END)::FLOAT / NULLIF(COUNT(id), 0)) * 100 AS completion_rate
        FROM
            public.survey_responses
        WHERE
            started_at >= v_from_date
            AND started_at <= v_to_date
            AND (selected_survey_ids IS NULL OR survey_id = ANY(selected_survey_ids))
        GROUP BY
            survey_id
    ),
    satisfaction_scores AS (
      SELECT
        sr.survey_id,
        AVG(CASE WHEN qr.answer_text ~ '^[0-9]+(\.[0-9]+)?$' THEN qr.answer_text::numeric ELSE NULL END) AS satisfaction
      FROM public.question_responses qr
      JOIN public.questions q ON qr.question_id = q.id
      JOIN public.survey_responses sr ON qr.survey_response_id = sr.id
      WHERE
        q.question_type = 'rating_scale' AND
        sr.started_at >= v_from_date AND
        sr.started_at <= v_to_date AND
        (selected_survey_ids IS NULL OR sr.survey_id = ANY(selected_survey_ids)) AND
        qr.answer_text ~ '^[0-9]+(\\.[0-9]+)?$' -- Ensure answer_text is a valid number
      GROUP BY sr.survey_id
    )
    SELECT
        COALESCE(jsonb_agg(
            jsonb_build_object(
                'surveyTitle', s.title,
                'responses', COALESCE(rm.response_count, 0),
                'completionRate', COALESCE(rm.completion_rate, 0),
                'satisfaction', COALESCE(ss.satisfaction, 0)
            )
        ), '[]'::jsonb)
    INTO
        v_survey_comparison
    FROM
        response_metrics rm
    JOIN
        public.surveys s ON s.id = rm.survey_id
    LEFT JOIN
        satisfaction_scores ss ON s.id = ss.survey_id;

    -- Combine all data into a single JSONB object
    v_result := jsonb_build_object(
        'metrics', v_metrics,
        'timeSeriesData', v_time_series,
        'surveyComparison', v_survey_comparison
    );

    RETURN v_result;
END;
$$;
