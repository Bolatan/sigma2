--This function generates data for customized reports.
--It now differentiates between quantitative and qualitative questions.
--For quantitative questions, it provides aggregated data (counts, percentages).
--For qualitative questions, it provides the actual individual responses with respondent IDs.
CREATE OR REPLACE FUNCTION get_custom_report_data(
    p_survey_id UUID,
    p_sections TEXT[]
)
RETURNS JSONB AS $$
DECLARE
    final_report_data JSONB := '{}'::jsonb;
    total_responses INT;
    survey_info RECORD;
BEGIN
    -- Get total number of responses for percentage calculations
    SELECT count(*) INTO total_responses
    FROM survey_responses
    WHERE survey_id = p_survey_id AND completed_at IS NOT NULL;

    -- Get basic survey info
    SELECT s.title, s.description, c.name as company_name
    INTO survey_info
    FROM surveys s
    LEFT JOIN companies c ON s.company_id = c.id
    WHERE s.id = p_survey_id;

    -- Section: Study Overview
    IF 'study_overview' = ANY(p_sections) THEN
        final_report_data := final_report_data || jsonb_build_object(
            'study_overview', jsonb_build_object(
                'project_name', survey_info.title,
                'background', survey_info.description,
                'objectives', 'To be defined',
                'methodology', 'Online Survey',
                'total_responses', total_responses,
                'company_name', survey_info.company_name
            )
        );
    END IF;

    -- If no responses, return early
    IF total_responses = 0 THEN
        RETURN final_report_data;
    END IF;

    -- CTE to process and union quantitative and qualitative data
    WITH all_question_data AS (
        -- Quantitative Data (Aggregated)
        SELECT
            q.id as question_id,
            q.question_text,
            q.question_type,
            -- Simplified section categorization
            CASE
                WHEN lower(q.question_text) LIKE ANY (ARRAY['%location%', '%state%', '%city%', '%region%', '%gender%', '%sex%', '%age%', '%old are you%', '%occupation%', '%job%', '%income%', '%earn%', '%outlet type%', '%shop type%']) THEN 'respondent_profile'
                WHEN lower(q.question_text) LIKE ANY (ARRAY['%brand awareness%', '%aided awareness%', '%unaided awareness%', '%brand perception%', '%brand image%']) THEN 'brand_awareness_perception'
                WHEN lower(q.question_text) LIKE ANY (ARRAY['%brand usage%', '%purchase behavior%', '%frequency%']) THEN 'brand_usage_purchase_behavior'
                WHEN lower(q.question_text) LIKE ANY (ARRAY['%nps%', '%net promoter score%', '%csat%', '%customer satisfaction%', '%ces%', '%customer effort score%', '%loyalty%']) THEN 'customer_satisfaction_loyalty'
                WHEN lower(q.question_text) LIKE ANY (ARRAY['%challenges%', '%improvement%', '%pain points%']) THEN 'challenges_improvement_opportunities'
                WHEN lower(q.question_text) LIKE ANY (ARRAY['%outlet dynamics%', '%channel performance%']) THEN 'outlet_dynamics'
                WHEN lower(q.question_text) LIKE ANY (ARRAY['%stocking%', '%restocking%', '%inventory%']) THEN 'product_stocking_restocking'
                WHEN lower(q.question_text) LIKE ANY (ARRAY['%supply method%', '%distributor%', '%delivery%']) THEN 'supply_methods_barriers'
                WHEN lower(q.question_text) LIKE ANY (ARRAY['%trade margin%', '%pricing%', '%markup%']) THEN 'trade_margins_pricing'
                WHEN lower(q.question_text) LIKE ANY (ARRAY['%customer lifecycle%', '%onboarding%', '%training%', '%support%']) THEN 'trade_customer_lifecycle_support'
                WHEN lower(q.question_text) LIKE ANY (ARRAY['%drivers of purchase%', '%decision factors%']) THEN 'drivers_of_purchase'
                WHEN lower(q.question_text) LIKE ANY (ARRAY['%marketing channels%', '%awareness source%']) THEN 'marketing_channels_awareness'
                ELSE 'other_insights'
            END as section_key,
            (SELECT jsonb_agg(
                jsonb_build_object(
                    'answer', agg.answer_text,
                    'count', agg.answer_count,
                    'percentage', round((agg.answer_count::decimal / NULLIF(qt.total_question_responses, 0)) * 100, 2)
                ) ORDER BY agg.answer_count DESC)
            FROM (
                SELECT qr_inner.answer_text, COUNT(*) as answer_count
                FROM question_responses qr_inner
                WHERE qr_inner.question_id = q.id AND qr_inner.survey_response_id IN (SELECT id FROM survey_responses WHERE survey_id = p_survey_id AND completed_at IS NOT NULL)
                GROUP BY qr_inner.answer_text
            ) agg
            CROSS JOIN (
                SELECT COUNT(*) as total_question_responses
                FROM question_responses qr_total
                WHERE qr_total.question_id = q.id AND qr_total.survey_response_id IN (SELECT id FROM survey_responses WHERE survey_id = p_survey_id AND completed_at IS NOT NULL)
            ) qt) as answers
        FROM questions q
        WHERE q.survey_id = p_survey_id
          AND q.question_type IN ('multiple_choice', 'dropdown', 'rating_scale', 'nps', 'radio_group')

        UNION ALL

        -- Qualitative Data (Individual Responses)
        SELECT
            q.id as question_id,
            q.question_text,
            q.question_type,
            -- Simplified section categorization
            CASE
                WHEN lower(q.question_text) LIKE ANY (ARRAY['%location%', '%state%', '%city%', '%region%', '%gender%', '%sex%', '%age%', '%old are you%', '%occupation%', '%job%', '%income%', '%earn%', '%outlet type%', '%shop type%']) THEN 'respondent_profile'
                WHEN lower(q.question_text) LIKE ANY (ARRAY['%brand awareness%', '%aided awareness%', '%unaided awareness%', '%brand perception%', '%brand image%']) THEN 'brand_awareness_perception'
                WHEN lower(q.question_text) LIKE ANY (ARRAY['%brand usage%', '%purchase behavior%', '%frequency%']) THEN 'brand_usage_purchase_behavior'
                WHEN lower(q.question_text) LIKE ANY (ARRAY['%nps%', '%net promoter score%', '%csat%', '%customer satisfaction%', '%ces%', '%customer effort score%', '%loyalty%']) THEN 'customer_satisfaction_loyalty'
                WHEN lower(q.question_text) LIKE ANY (ARRAY['%challenges%', '%improvement%', '%pain points%']) THEN 'challenges_improvement_opportunities'
                WHEN lower(q.question_text) LIKE ANY (ARRAY['%outlet dynamics%', '%channel performance%']) THEN 'outlet_dynamics'
                WHEN lower(q.question_text) LIKE ANY (ARRAY['%stocking%', '%restocking%', '%inventory%']) THEN 'product_stocking_restocking'
                WHEN lower(q.question_text) LIKE ANY (ARRAY['%supply method%', '%distributor%', '%delivery%']) THEN 'supply_methods_barriers'
                WHEN lower(q.question_text) LIKE ANY (ARRAY['%trade margin%', '%pricing%', '%markup%']) THEN 'trade_margins_pricing'
                WHEN lower(q.question_text) LIKE ANY (ARRAY['%customer lifecycle%', '%onboarding%', '%training%', '%support%']) THEN 'trade_customer_lifecycle_support'
                WHEN lower(q.question_text) LIKE ANY (ARRAY['%drivers of purchase%', '%decision factors%']) THEN 'drivers_of_purchase'
                WHEN lower(q.question_text) LIKE ANY (ARRAY['%marketing channels%', '%awareness source%']) THEN 'marketing_channels_awareness'
                ELSE 'other_insights'
            END as section_key,
            jsonb_agg(
                jsonb_build_object(
                    'answer', COALESCE(qr.answer_text, qr.file_url, qr.answer_data::text),
                    'respondent_id', sr.id
                )
            ) as answers
        FROM questions q
        JOIN question_responses qr ON q.id = qr.question_id
        JOIN survey_responses sr ON qr.survey_response_id = sr.id
        WHERE q.survey_id = p_survey_id
          AND sr.completed_at IS NOT NULL
          AND q.question_type IN ('free_text', 'text_area', 'picture_upload', 'audio_recording')
          AND COALESCE(qr.answer_text, qr.file_url, qr.answer_data::text) IS NOT NULL
        GROUP BY q.id, q.question_text, q.question_type, section_key
    ),
    sections_json AS (
        SELECT
            section_key,
            jsonb_agg(
                jsonb_build_object(
                    'question', question_text,
                    'answers', answers
                )
            ) as section_data
        FROM all_question_data
        WHERE (section_key = ANY(p_sections) OR ('other_insights' = ANY(p_sections) AND section_key = 'other_insights'))
          AND jsonb_array_length(answers) > 0
        GROUP BY section_key
    )
    -- Merge the aggregated question data into the main report object
    SELECT final_report_data || COALESCE(jsonb_object_agg(section_key, section_data), '{}'::jsonb)
    INTO final_report_data
    FROM sections_json;

    RETURN final_report_data;
END;
$$ LANGUAGE plpgsql;