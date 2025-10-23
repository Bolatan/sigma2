-- This script fixes the "set-returning functions are not allowed in CASE" error
-- in the get_custom_report_data function.
--
-- The previous version used a CASE statement inside a LATERAL join to handle
-- different question types, which is not allowed when one of the branches
-- contains a set-returning function (like jsonb_array_elements_text).
--
-- This new version fixes the issue by:
-- 1. Creating separate CTEs for different quantitative answer types:
--    - `unpacked_mc_answers`: Handles 'multiple_choice' by unnesting answer arrays.
--    - `other_quant_answers`: Handles other quantitative types that use answer_text.
-- 2. Combining the results of these CTEs using UNION ALL.
-- 3. Performing the final aggregation on the combined, normalized data.
-- This removes the need for a CASE statement and resolves the error.

CREATE OR REPLACE FUNCTION get_custom_report_data(
    p_survey_id UUID,
    p_sections TEXT []
)
RETURNS JSONB AS $$
DECLARE
    final_report_data JSONB := '{}'::jsonb;
    report_section_json JSONB;
BEGIN
    IF 'question_analysis' = ANY(p_sections) THEN
        WITH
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
        -- CTE for multiple choice questions, unnesting the array
        unpacked_mc_answers AS (
            SELECT
                q.id as question_id,
                jsonb_array_elements_text(qr.answer_data) as answer
            FROM questions q
            JOIN question_responses qr ON q.id = qr.question_id
            WHERE q.survey_id = p_survey_id
              AND q.question_type = 'multiple_choice'
              AND qr.answer_data IS NOT NULL AND jsonb_typeof(qr.answer_data) = 'array'
        ),
        -- CTE for other quantitative questions
        other_quant_answers AS (
            SELECT
                q.id as question_id,
                qr.answer_text as answer
            FROM questions q
            JOIN question_responses qr ON q.id = qr.question_id
            WHERE q.survey_id = p_survey_id
              AND q.question_type IN ('dropdown', 'rating_scale', 'nps', 'single_choice')
              AND qr.answer_text IS NOT NULL
        ),
        -- Combine all quantitative answers
        all_quantitative_answers AS (
            SELECT question_id, answer FROM unpacked_mc_answers
            UNION ALL
            SELECT question_id, answer FROM other_quant_answers
        ),
        -- Count and group the combined answers
        counted_answers AS (
            SELECT
                question_id,
                answer,
                COUNT(*) as count
            FROM all_quantitative_answers
            GROUP BY question_id, answer
        ),
        -- Aggregate the counted answers into JSONB objects with percentages
        aggregated_answers AS (
            SELECT
                ca.question_id,
                jsonb_agg(
                    jsonb_build_object(
                        'answer', ca.answer,
                        'count', ca.count,
                        'percentage', ROUND((ca.count::decimal * 100) / NULLIF(qtr.total_responses, 0), 1)
                    ) ORDER BY ca.count DESC
                ) as answer_data
            FROM counted_answers ca
            JOIN question_total_responses qtr ON ca.question_id = qtr.question_id
            GROUP BY ca.question_id
        ),
        -- Gather all individual, raw responses for EVERY question.
        individual_answers AS (
            SELECT
                q.id as question_id,
                COALESCE(jsonb_agg(
                    jsonb_build_object('answer', COALESCE(to_jsonb(qr.file_url), to_jsonb(qr.answer_text), qr.answer_data, to_jsonb('No Response'::text)))
                ORDER BY sr.completed_at), '[]'::jsonb) as individual_responses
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

    -- Fetch study_overview if requested
    IF 'study_overview' = ANY(p_sections) THEN
        WITH response_counts AS (
            SELECT
                COUNT(*) as total_responses,
                COUNT(CASE WHEN completed_at IS NOT NULL THEN 1 END) as completed_responses
            FROM survey_responses
            WHERE survey_id = p_survey_id
        )
        SELECT jsonb_build_object(
            'study_overview', jsonb_build_object(
                'project_name', s.title,
                'status', s.status,
                'total_questions', (SELECT COUNT(*) FROM questions WHERE survey_id = p_survey_id),
                'company_name', COALESCE(c.name, 'N/A'),
                'total_responses', rc.total_responses,
                'completed_responses', rc.completed_responses,
                'completion_rate', CASE
                    WHEN rc.total_responses > 0
                    THEN ROUND((rc.completed_responses::decimal * 100) / rc.total_responses, 2)
                    ELSE 0
                END,
                'background', 'Default background text', -- Placeholder
                'objectives', 'Default objectives text'  -- Placeholder
            )
        )
        INTO report_section_json
        FROM surveys s
        CROSS JOIN response_counts rc
        LEFT JOIN company_surveys cs ON s.id = cs.survey_id
        LEFT JOIN companies c ON cs.company_id = c.id
        WHERE s.id = p_survey_id
        -- Assuming one company per survey for this report context
        LIMIT 1;

        final_report_data := final_report_data || COALESCE(report_section_json, '{}'::jsonb);
    END IF;


    RETURN final_report_data;

END;
$$ LANGUAGE plpgsql;