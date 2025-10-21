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

    -- Define common CTEs once to be reused across all calculations
    WITH filtered_responses AS (
        SELECT id, survey_id, started_at, completed_at
        FROM public.survey_responses sr
        WHERE sr.started_at >= v_from_date
          AND sr.started_at <= v_to_date
          AND (selected_survey_ids IS NULL OR sr.survey_id = ANY(selected_survey_ids))
    ),
    question_counts AS (
        SELECT
            s.id as survey_id,
            COUNT(q.id) as total_questions
        FROM public.surveys s
        JOIN public.questions q ON s.id = q.survey_id
        WHERE (selected_survey_ids IS NULL OR s.id = ANY(selected_survey_ids))
        GROUP BY s.id
    ),
    answered_question_counts AS (
        SELECT
            fr.id as survey_response_id,
            COUNT(qr.id) as answered_questions
        FROM filtered_responses fr
        JOIN public.question_responses qr ON fr.id = qr.survey_response_id
        GROUP BY fr.id
    ),
    response_metrics AS (
        SELECT
            fr.id,
            fr.survey_id,
            s.title as survey_title,
            fr.started_at,
            qc.total_questions,
            COALESCE(aqc.answered_questions, 0) as answered_questions,
            CASE
                WHEN fr.completed_at IS NOT NULL THEN EXTRACT(EPOCH FROM (fr.completed_at - fr.started_at))
                ELSE NULL
            END as duration_seconds
        FROM filtered_responses fr
        JOIN public.surveys s ON fr.survey_id = s.id
        JOIN question_counts qc ON fr.survey_id = qc.survey_id
        LEFT JOIN answered_question_counts aqc ON fr.id = aqc.survey_response_id
    )
    SELECT
        jsonb_build_object(
            'totalResponses', COUNT(id),
            'avgCompletionRate', COALESCE(SUM(answered_questions)::FLOAT / NULLIF(SUM(total_questions), 0) * 100, 0),
            'avgResponseTime', COALESCE(AVG(duration_seconds) / 60, 0)
        )
    INTO
        v_metrics
    FROM
        response_metrics;

    -- Generate time series data using the main CTE
    WITH date_series AS (
        SELECT generate_series(
            DATE_TRUNC('day', v_from_date),
            DATE_TRUNC('day', v_to_date),
            '1 day'::interval
        ) as day
    ),
    daily_metrics AS (
        SELECT
            sr.started_at::date as day,
            COUNT(sr.id) as response_count,
            (SUM(aqc.answered_questions)::FLOAT / NULLIF(SUM(qc.total_questions), 0)) * 100 as completion_rate,
            AVG(EXTRACT(EPOCH FROM (sr.completed_at - sr.started_at))) / 60 as avg_time
        FROM public.survey_responses sr
        JOIN public.surveys s ON sr.survey_id = s.id
        JOIN question_counts qc ON sr.survey_id = qc.survey_id
        LEFT JOIN answered_question_counts aqc ON sr.id = aqc.survey_response_id
        WHERE sr.started_at >= v_from_date
            AND sr.started_at <= v_to_date
            AND (selected_survey_ids IS NULL OR sr.survey_id = ANY(selected_survey_ids))
        GROUP BY day
    )
    SELECT
        COALESCE(jsonb_agg(
            jsonb_build_object(
                'date', d.day::date,
                'responses', COALESCE(dm.response_count, 0),
                'completionRate', COALESCE(dm.completion_rate, 0),
                'avgTime', COALESCE(dm.avg_time, 0)
            ) ORDER BY d.day
        ), '[]'::jsonb)
    INTO
        v_time_series
    FROM
        date_series d
    LEFT JOIN
        daily_metrics dm ON dm.day = d.day::date;

    -- Generate survey comparison data using the main CTE
    WITH survey_metrics AS (
        SELECT
            sr.survey_id,
            s.title as survey_title,
            COUNT(sr.id) AS response_count,
            (SUM(aqc.answered_questions)::FLOAT / NULLIF(SUM(qc.total_questions), 0)) * 100 AS completion_rate
        FROM
            public.survey_responses sr
        JOIN public.surveys s ON sr.survey_id = s.id
        JOIN question_counts qc ON sr.survey_id = qc.survey_id
        LEFT JOIN answered_question_counts aqc ON sr.id = aqc.survey_response_id
        WHERE sr.started_at >= v_from_date
            AND sr.started_at <= v_to_date
            AND (selected_survey_ids IS NULL OR sr.survey_id = ANY(selected_survey_ids))
        GROUP BY
            sr.survey_id, s.title
    ),
    satisfaction_scores AS (
      SELECT
        sr.survey_id,
        AVG(CASE WHEN qr.answer_text ~ '^[0-9]+(\.[0-9]+)?$' THEN qr.answer_text::numeric ELSE NULL END) AS satisfaction
      FROM public.question_responses qr
      JOIN public.questions q ON qr.question_id = q.id
      JOIN public.survey_responses sr ON qr.survey_response_id = sr.id
      WHERE
        q.question_type IN ('rating_scale', 'nps') AND
        sr.started_at >= v_from_date AND
        sr.started_at <= v_to_date AND
        (selected_survey_ids IS NULL OR sr.survey_id = ANY(selected_survey_ids))
      GROUP BY sr.survey_id
    )
    SELECT
        COALESCE(jsonb_agg(
            jsonb_build_object(
                'surveyTitle', sm.survey_title,
                'responses', COALESCE(sm.response_count, 0),
                'completionRate', COALESCE(sm.completion_rate, 0),
                'satisfaction', COALESCE(ss.satisfaction, 0)
            )
        ), '[]'::jsonb)
    INTO
        v_survey_comparison
    FROM
        survey_metrics sm
    LEFT JOIN
        satisfaction_scores ss ON sm.survey_id = ss.survey_id;

    -- Combine all data into a single JSONB object
    v_result := jsonb_build_object(
        'metrics', v_metrics,
        'timeSeriesData', v_time_series,
        'surveyComparison', v_survey_comparison
    );

    RETURN v_result;
END;
$$;
