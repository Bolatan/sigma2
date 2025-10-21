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
    v_result JSONB;
BEGIN
    v_to_date := NOW();
    v_from_date := v_to_date - (time_range_days || ' days')::interval;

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
    ),
    metrics AS (
        SELECT
            jsonb_build_object(
                'totalResponses', COUNT(id),
                'avgCompletionRate', COALESCE(SUM(answered_questions)::FLOAT / NULLIF(SUM(total_questions), 0) * 100, 0),
                'avgResponseTime', COALESCE(AVG(duration_seconds) / 60, 0)
            ) as metrics_json
        FROM
            response_metrics
    ),
    date_series AS (
        SELECT generate_series(
            DATE_TRUNC('day', v_from_date),
            DATE_TRUNC('day', v_to_date),
            '1 day'::interval
        ) as day
    ),
    daily_metrics AS (
        SELECT
            started_at::date as day,
            COUNT(id) as response_count,
            (SUM(answered_questions)::FLOAT / NULLIF(SUM(total_questions), 0)) * 100 as completion_rate,
            AVG(duration_seconds) / 60 as avg_time
        FROM response_metrics
        GROUP BY day
    ),
    time_series AS (
        SELECT
            COALESCE(jsonb_agg(
                jsonb_build_object(
                    'date', d.day::date,
                    'responses', COALESCE(dm.response_count, 0),
                    'completionRate', COALESCE(dm.completion_rate, 0),
                    'avgTime', COALESCE(dm.avg_time, 0)
                ) ORDER BY d.day
            ), '[]'::jsonb) as time_series_json
        FROM
            date_series d
        LEFT JOIN
            daily_metrics dm ON dm.day = d.day::date
    ),
    survey_metrics AS (
        SELECT
            survey_id,
            survey_title,
            COUNT(id) AS response_count,
            (SUM(answered_questions)::FLOAT / NULLIF(SUM(total_questions), 0)) * 100 AS completion_rate
        FROM
            response_metrics
        GROUP BY
            survey_id, survey_title
    ),
    satisfaction_scores AS (
      SELECT
        sr.survey_id,
        AVG(CASE WHEN qr.answer_text ~ '^[0-9]+(\.[0-9]+)?$' THEN qr.answer_text::numeric ELSE NULL END) AS satisfaction
      FROM public.question_responses qr
      JOIN public.questions q ON qr.question_id = q.id
      JOIN filtered_responses sr ON qr.survey_response_id = sr.id
      WHERE
        q.question_type IN ('rating_scale', 'nps')
      GROUP BY sr.survey_id
    ),
    survey_comparison AS (
        SELECT
            COALESCE(jsonb_agg(
                jsonb_build_object(
                    'surveyTitle', sm.survey_title,
                    'responses', COALESCE(sm.response_count, 0),
                    'completionRate', COALESCE(sm.completion_rate, 0),
                    'satisfaction', COALESCE(ss.satisfaction, 0)
                )
            ), '[]'::jsonb) as survey_comparison_json
        FROM
            survey_metrics sm
        LEFT JOIN
            satisfaction_scores ss ON sm.survey_id = ss.survey_id
    )
    SELECT
        jsonb_build_object(
            'metrics', m.metrics_json,
            'timeSeriesData', ts.time_series_json,
            'surveyComparison', sc.survey_comparison_json
        )
    INTO
        v_result
    FROM
        metrics m,
        time_series ts,
        survey_comparison sc;

    RETURN v_result;
END;
$$;
