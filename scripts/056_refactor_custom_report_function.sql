-- This function generates data for customized reports based on selected sections.
-- It has been refactored for simplicity, performance, and accuracy.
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

    -- Section: Study Overview (always included if requested)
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

    -- Aggregate all question responses data in a single, comprehensive CTE
    WITH all_question_data AS (
        SELECT
            q.id as question_id,
            q.question_text,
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
                ELSE 'other_insights' -- Fallback section for uncategorized questions
            END as section_key,
            qr.answer_text,
            COUNT(qr.id) as answer_count
        FROM questions q
        JOIN question_responses qr ON q.id = qr.question_id
        JOIN survey_responses sr ON qr.survey_response_id = sr.id
        WHERE q.survey_id = p_survey_id
          AND sr.completed_at IS NOT NULL
          AND qr.answer_text IS NOT NULL AND qr.answer_text <> ''
        GROUP BY q.id, q.question_text, qr.answer_text
    ),
    question_totals AS (
        SELECT
            question_id,
            SUM(answer_count) as total_question_responses
        FROM all_question_data
        GROUP BY question_id
    ),
    aggregated_answers AS (
        SELECT
            aqd.section_key,
            aqd.question_id,
            aqd.question_text,
            jsonb_build_object(
                'answer', aqd.answer_text,
                'count', aqd.answer_count,
                'percentage', round((aqd.answer_count::decimal / NULLIF(qt.total_question_responses, 0)) * 100, 2)
            ) as answer_data
        FROM all_question_data aqd
        JOIN question_totals qt ON aqd.question_id = aqd.question_id
    ),
    questions_json AS (
        SELECT
            section_key,
            question_id,
            question_text,
            jsonb_agg(answer_data ORDER BY (answer_data->>'count')::int DESC) as answers
        FROM aggregated_answers
        GROUP BY section_key, question_id, question_text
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
        FROM questions_json
        WHERE section_key = ANY(p_sections) OR ('other_insights' = ANY(p_sections) AND section_key = 'other_insights')
        GROUP BY section_key
    )
    -- Merge the aggregated question data into the main report object
    SELECT final_report_data || COALESCE(jsonb_object_agg(section_key, section_data), '{}'::jsonb)
    INTO final_report_data
    FROM sections_json;

    RETURN final_report_data;
END;
$$ LANGUAGE plpgsql;