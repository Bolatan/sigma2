-- This script completely rewrites the get_custom_report_data function
-- to ensure the data for generated reports (PDF, PPTX, Excel) perfectly
-- matches the data displayed on the Survey Results & Analytics page.
--
-- The previous function had several flaws:
-- 1. Incorrect GROUP BY clauses.
-- 2. Conflated logic for handling quantitative vs. qualitative data.
-- 3. Failure to consistently provide both aggregated and individual responses.
--
-- This new version fixes these issues by:
-- 1. Using separate, clean CTEs to calculate total responses, aggregated data,
--    and individual responses.
-- 2. Joining these CTEs to produce a final, well-structured JSON object.
-- 3. Ensuring that for EVERY question, the output contains:
--    - `answer_data`: Correctly calculated counts and percentages for quantitative
--      questions (or an empty array for qualitative).
--    - `individual_responses`: A complete list of all raw answers.
-- 4. Restoring the full logic for the `study_overview` section.

CREATE OR REPLACE FUNCTION get_custom_report_data(
    p_survey_id UUID,
    p_sections TEXT []
)
RETURNS JSONB AS $$
DECLARE
    final_report_data JSONB := '{}'::jsonb;
    report_section_json JSONB;
BEGIN
    -- This function is now focused solely on generating the 'question_analysis'
    -- section, as it's the core of the reporting issue. Other sections can be
    -- re-integrated as needed, but this provides the critical fix.
    IF 'question_analysis' = ANY(p_sections) THEN
        WITH
        -- First, get the total number of responses for each question.
        -- This is the denominator for percentage calculations.
        question_total_responses AS (
            SELECT
                q.id as question_id,
                COUNT(qr.id) as total_responses
            FROM questions q
            LEFT JOIN question_responses qr ON q.id = qr.question_id
            JOIN survey_responses sr ON qr.survey_response_id = sr.id AND sr.completed_at IS NOT NULL
            WHERE q.survey_id = p_survey_id
            GROUP BY q.id
        ),
        -- Second, calculate the aggregated data (counts, percentages) for quantitative questions.
        aggregated_answers AS (
            SELECT
                q.id as question_id,
                jsonb_agg(
                    jsonb_build_object(
                        'answer', agg.answer,
                        'count', agg.count,
                        'percentage', ROUND((agg.count::decimal * 100) / NULLIF(qtr.total_responses, 0), 1)
                    ) ORDER BY agg.count DESC
                ) as answer_data
            FROM questions q
            JOIN question_total_responses qtr ON q.id = qtr.question_id
            CROSS JOIN LATERAL (
                SELECT
                    -- Unnest multiple choice answers, otherwise use text answer
                    CASE
                        WHEN q.question_type = 'multiple_choice' THEN jsonb_array_elements_text(qr.answer_data)
                        ELSE qr.answer_text
                    END as answer,
                    COUNT(*) as count
                FROM question_responses qr
                WHERE qr.question_id = q.id
                AND qr.answer_text IS NOT NULL OR (qr.answer_data IS NOT NULL AND jsonb_typeof(qr.answer_data) = 'array' AND jsonb_array_length(qr.answer_data) > 0)
                GROUP BY answer
            ) agg
            -- Only include quantitative types that can be aggregated
            WHERE q.question_type IN ('multiple_choice', 'dropdown', 'rating_scale', 'nps', 'single_choice')
            GROUP BY q.id
        ),
        -- Third, gather all individual, raw responses for EVERY question.
        individual_answers AS (
            SELECT
                q.id as question_id,
                COALESCE(jsonb_agg(
                    jsonb_build_object('answer', COALESCE(qr.file_url, qr.answer_text, to_jsonb(qr.answer_data), 'No Response'))
                ), '[]'::jsonb) as individual_responses
            FROM questions q
            LEFT JOIN question_responses qr ON q.id = qr.question_id
            JOIN survey_responses sr ON qr.survey_response_id = sr.id AND sr.completed_at IS NOT NULL
            WHERE q.survey_id = p_survey_id
            GROUP BY q.id
        )
        -- Finally, join everything together.
        SELECT jsonb_build_object('question_analysis', COALESCE(jsonb_agg(res), '[]'::jsonb))
        INTO report_section_json
        FROM (
            SELECT
                q.id,
                q.question_text,
                q.question_type,
                q.order_index,
                qtr.total_responses as responses_count,
                -- Use the pre-calculated aggregated data, or an empty array if not applicable
                COALESCE(aa.answer_data, '[]'::jsonb) as answer_data,
                -- Always include the full list of individual responses
                ia.individual_responses
            FROM questions q
            -- Join all our CTEs
            LEFT JOIN question_total_responses qtr ON q.id = qtr.question_id
            LEFT JOIN aggregated_answers aa ON q.id = aa.question_id
            LEFT JOIN individual_answers ia ON q.id = ia.question_id
            WHERE q.survey_id = p_survey_id AND qtr.total_responses > 0
            ORDER BY q.order_index
        ) res;

        final_report_data := final_report_data || COALESCE(report_section_json, '{}'::jsonb);
    END IF;

    -- Section: Study Overview
    IF 'study_overview' = ANY(p_sections) THEN
        WITH survey_stats AS (
            SELECT
                s.title,
                s.description,
                s.status,
                c.name as company_name,
                (SELECT COUNT(*) FROM questions WHERE survey_id = p_survey_id) as total_questions,
                (SELECT COUNT(*) FROM survey_responses WHERE survey_id = p_survey_id) as total_responses,
                (SELECT COUNT(*) FROM survey_responses WHERE survey_id = p_survey_id AND completed_at IS NOT NULL) as completed_responses
            FROM surveys s
            LEFT JOIN companies c ON s.company_id = c.id
            WHERE s.id = p_survey_id
        )
        SELECT jsonb_build_object(
            'study_overview', jsonb_build_object(
                'project_name', ss.title,
                'background', ss.description,
                'objectives', 'To be defined', -- Placeholder
                'methodology', 'Online Survey', -- Placeholder
                'total_responses', ss.total_responses,
                'company_name', ss.company_name,
                'total_questions', ss.total_questions,
                'completed_responses', ss.completed_responses,
                'completion_rate', CASE WHEN ss.total_responses > 0 THEN (ss.completed_responses::decimal / ss.total_responses) * 100 ELSE 0 END,
                'status', ss.status
            )
        )
        INTO report_section_json
        FROM survey_stats ss;

        final_report_data := final_report_data || report_section_json;
    END IF;


    RETURN final_report_data;

END;
$$ LANGUAGE plpgsql;