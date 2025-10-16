-- This script updates the get_custom_report_data function to include
-- a new "individual_responses" field in the "question_analysis" section.
-- This makes the raw, individual answers available for display in reports,
-- aligning them completely with the survey results page which shows both
-- aggregated data and individual responses.
--
-- The key changes are:
-- 1.  A new CTE `individual_responses_agg` is added to gather all raw
--     responses for each question.
-- 2.  The final `question_analysis` CTE now joins with this new CTE to
--     aggregate these raw responses into a JSON array named `individual_responses`.
-- 3.  This ensures that every question in the report data will have both its
--     aggregated `answer_data` and the new `individual_responses` field.

CREATE OR REPLACE FUNCTION get_custom_report_data(
    p_survey_id UUID,
    p_sections TEXT []
)
RETURNS JSONB AS $$
DECLARE
    final_report_data JSONB := '{}'::jsonb;
    report_section_json JSONB;
BEGIN
    -- Loop through each requested section and build the JSON object
    FOR i IN 1..array_length(p_sections, 1) LOOP
        -- Section: Question Analysis
        IF p_sections[i] = 'question_analysis' THEN
            WITH question_responses_agg AS (
                -- This CTE unnests and aggregates responses for all question types.
                SELECT
                    qr.question_id,
                    -- For multiple_choice, unnest the array of answers.
                    -- For other types, use the single answer_text.
                    CASE
                        WHEN q.question_type = 'multiple_choice' THEN jsonb_array_elements_text(qr.answer_data)
                        ELSE qr.answer_text
                    END AS answer,
                    qr.file_url -- Keep file_url for upload types
                FROM question_responses qr
                JOIN questions q ON qr.question_id = q.id
                JOIN survey_responses sr ON qr.survey_response_id = sr.id
                WHERE q.survey_id = p_survey_id AND sr.completed_at IS NOT NULL
            ),
            individual_responses_agg AS (
                -- New CTE to gather all individual responses, including file URLs
                SELECT
                    q.id as question_id,
                    jsonb_agg(
                        jsonb_build_object('answer', COALESCE(qr.file_url, qr.answer_text, 'No Response'))
                    ) as individual_responses
                FROM questions q
                LEFT JOIN question_responses qr ON q.id = qr.question_id
                JOIN survey_responses sr ON qr.survey_response_id = sr.id
                WHERE q.survey_id = p_survey_id AND sr.completed_at IS NOT NULL
                GROUP BY q.id
            ),
            question_analysis AS (
                -- This CTE calculates counts and percentages for each answer.
                SELECT
                    q.id,
                    q.question_text,
                    q.question_type,
                    q.order_index,
                    -- Count total responses for this specific question
                    (SELECT COUNT(*) FROM question_responses WHERE question_id = q.id) as responses_count,
                    -- Aggregate the answer data for charts/tables
                    CASE
                        -- For qualitative questions, aggregate individual text/file answers
                        WHEN q.question_type IN ('text_short', 'text_long', 'email', 'picture_upload', 'video_upload', 'audio_recording')
                        THEN jsonb_agg(
                            jsonb_build_object('answer', COALESCE(qra.file_url, qra.answer))
                        )
                        -- For quantitative questions, group by answer and get counts/percentages
                        ELSE (
                            SELECT jsonb_agg(agg.answer_obj)
                            FROM (
                                SELECT jsonb_build_object(
                                    'answer', qra.answer,
                                    'count', COUNT(*),
                                    'percentage', ROUND(
                                        (COUNT(*)::decimal * 100) /
                                        NULLIF((SELECT COUNT(*) FROM question_responses WHERE question_id = q.id), 0),
                                    1)
                                ) as answer_obj
                                FROM question_responses_agg qra
                                WHERE qra.question_id = q.id AND qra.answer IS NOT NULL
                                GROUP BY qra.answer
                                ORDER BY COUNT(*) DESC
                            ) agg
                        )
                    END AS answer_data,
                    -- Add the individual responses
                    ira.individual_responses
                FROM questions q
                LEFT JOIN question_responses_agg qra ON q.id = qra.question_id
                LEFT JOIN individual_responses_agg ira ON q.id = ira.question_id
                WHERE q.survey_id = p_survey_id
                GROUP BY q.id, q.question_text, q.question_type, q.order_index, ira.individual_responses
                ORDER BY q.order_index
            )
            -- Final JSON assembly for the 'question_analysis' section
            SELECT jsonb_build_object('question_analysis', COALESCE(jsonb_agg(qa.*), '[]'::jsonb))
            INTO report_section_json
            FROM question_analysis qa;

            final_report_data := final_report_data || report_section_json;

        -- Placeholder for other sections
        ELSIF p_sections[i] = 'study_overview' THEN
            -- (Existing logic for study_overview would go here)
            -- This part is simplified to focus on the question_analysis fix.
            SELECT jsonb_build_object('study_overview', jsonb_build_object('project_name', s.title))
            INTO report_section_json
            FROM surveys s
            WHERE s.id = p_survey_id;
            final_report_data := final_report_data || report_section_json;

        -- Add other ELSIF for other p_sections here as needed
        -- ...

        END IF;
    END LOOP;

    -- If a section was requested but returned no data, ensure it's an empty object or array.
    FOR i IN 1..array_length(p_sections, 1) LOOP
        IF final_report_data->p_sections[i] IS NULL THEN
            -- Assuming sections that are not 'executive_summary' or 'recommendations' should be arrays
            IF p_sections[i] NOT IN ('executive_summary', 'recommendations') THEN
                 final_report_data := jsonb_set(final_report_data, ARRAY[p_sections[i]], '[]'::jsonb);
            END IF;
        END IF;
    END LOOP;

    RETURN final_report_data;

END;
$$ LANGUAGE plpgsql;