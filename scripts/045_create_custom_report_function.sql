CREATE OR REPLACE FUNCTION get_custom_report_data(p_survey_id UUID, p_sections TEXT[])
RETURNS JSONB AS $$
DECLARE
    final_report_data JSONB := '{}'::jsonb;
    study_overview_data JSONB;
    core_insights_data JSONB;
    respondent_profile_data JSONB;
    regional_findings_data JSONB;
    survey_info RECORD;
    total_responses INT;
    location_question_id UUID;
BEGIN
    -- Get total number of completed responses
    SELECT count(*) INTO total_responses
    FROM survey_responses
    WHERE survey_id = p_survey_id AND completed_at IS NOT NULL;

    -- Get basic survey info
    SELECT s.title, s.description, c.name as company_name
    INTO survey_info
    FROM surveys s
    LEFT JOIN companies c ON s.company_id = c.id
    WHERE s.id = p_survey_id;

    -- Build Study Overview section
    IF 'study_overview' = ANY(p_sections) THEN
        study_overview_data := jsonb_build_object(
            'study_overview', jsonb_build_object(
                'project_name', survey_info.title,
                'background', survey_info.description,
                'objectives', 'To be defined',
                'methodology', 'Online Survey',
                'total_responses', total_responses,
                'company_name', survey_info.company_name
            )
        );
        final_report_data := final_report_data || study_overview_data;
    END IF;

    -- Exit early if no responses
    IF total_responses = 0 THEN
        RETURN final_report_data;
    END IF;

    -- Create a temporary table to hold categorized questions
    CREATE TEMP TABLE categorized_questions AS
    SELECT
        id,
        question_text,
        CASE
            WHEN lower(question_text) LIKE ANY (ARRAY['%location%', '%state%', '%city%', '%region%', '%gender%', '%sex%', '%age%', '%old are you%', '%occupation%', '%job%', '%income%', '%earn%', '%outlet type%', '%shop type%']) THEN 'respondent_profile'
            WHEN lower(question_text) LIKE ANY (ARRAY['%brand awareness%', '%aided awareness%', '%unaided awareness%', '%brand perception%', '%brand image%']) THEN 'brand_awareness_perception'
            WHEN lower(question_text) LIKE ANY (ARRAY['%brand usage%', '%purchase behavior%', '%frequency%']) THEN 'brand_usage_purchase_behavior'
            WHEN lower(question_text) LIKE ANY (ARRAY['%nps%', '%net promoter score%', '%csat%', '%customer satisfaction%', '%ces%', '%customer effort score%', '%loyalty%']) THEN 'customer_satisfaction_loyalty'
            WHEN lower(question_text) LIKE ANY (ARRAY['%challenges%', '%improvement%', '%pain points%']) THEN 'challenges_improvement_opportunities'
            WHEN lower(question_text) LIKE ANY (ARRAY['%outlet dynamics%', '%channel performance%']) THEN 'outlet_dynamics'
            WHEN lower(question_text) LIKE ANY (ARRAY['%stocking%', '%restocking%', '%inventory%']) THEN 'product_stocking_restocking'
            WHEN lower(question_text) LIKE ANY (ARRAY['%supply method%', '%distributor%', '%delivery%']) THEN 'supply_methods_barriers'
            WHEN lower(question_text) LIKE ANY (ARRAY['%trade margin%', '%pricing%', '%markup%']) THEN 'trade_margins_pricing'
            WHEN lower(question_text) LIKE ANY (ARRAY['%customer lifecycle%', '%onboarding%', '%training%', '%support%']) THEN 'trade_customer_lifecycle_support'
            WHEN lower(question_text) LIKE ANY (ARRAY['%drivers of purchase%', '%decision factors%']) THEN 'drivers_of_purchase'
            WHEN lower(question_text) LIKE ANY (ARRAY['%marketing channels%', '%awareness source%']) THEN 'marketing_channels_awareness'
            ELSE 'other'
        END AS section_key
    FROM questions
    WHERE survey_id = p_survey_id;

    -- Create a temporary table for pre-aggregated answer counts
    CREATE TEMP TABLE answer_counts AS
    SELECT
        cq.section_key,
        cq.id AS question_id,
        cq.question_text,
        qr.answer_text,
        count(qr.id) AS answer_count
    FROM question_responses qr
    JOIN survey_responses sr ON qr.survey_response_id = sr.id
    JOIN categorized_questions cq ON qr.question_id = cq.id
    WHERE sr.survey_id = p_survey_id
      AND sr.completed_at IS NOT NULL
      AND qr.answer_text IS NOT NULL AND qr.answer_text <> ''
    GROUP BY cq.section_key, cq.id, cq.question_text, qr.answer_text;

    -- Create a temporary table for aggregated answers with percentages
    CREATE TEMP TABLE aggregated_answers AS
    WITH question_totals AS (
        SELECT question_id, SUM(answer_count) as total_for_question
        FROM answer_counts
        GROUP BY question_id
    )
    SELECT
        ac.section_key,
        ac.question_id,
        ac.question_text,
        ac.answer_text,
        ac.answer_count,
        round((ac.answer_count::decimal / NULLIF(qt.total_for_question, 0)) * 100, 2) as percentage
    FROM answer_counts ac
    JOIN question_totals qt ON ac.question_id = qt.question_id;

    -- Build Respondent Profile section
    IF 'respondent_profile' = ANY(p_sections) THEN
        WITH answers_agg AS (
            SELECT
                question_id,
                jsonb_agg(
                    jsonb_build_object(
                        'answer', answer_text,
                        'count', answer_count,
                        'percentage', percentage
                    ) ORDER BY answer_count DESC
                ) as answers
            FROM aggregated_answers
            WHERE section_key = 'respondent_profile'
            GROUP BY question_id
        ),
        questions_agg AS (
             SELECT jsonb_agg(
                jsonb_build_object(
                    'question', aa.question_text,
                    'answers', ans.answers
                )
            ) as data
            FROM (SELECT DISTINCT question_id, question_text FROM aggregated_answers WHERE section_key = 'respondent_profile') aa
            JOIN answers_agg ans ON aa.question_id = ans.question_id
        )
        SELECT jsonb_build_object('respondent_profile', data) INTO respondent_profile_data FROM questions_agg;
        final_report_data := final_report_data || respondent_profile_data;
    END IF;

    -- Build Core Insights sections
    WITH answers_agg AS (
        SELECT
            question_id,
            jsonb_agg(
                jsonb_build_object(
                    'answer', answer_text,
                    'count', answer_count,
                    'percentage', percentage
                ) ORDER BY answer_count DESC
            ) as answers
        FROM aggregated_answers
        WHERE section_key <> 'respondent_profile' AND section_key <> 'other'
        GROUP BY question_id
    ),
    questions_agg AS (
        SELECT
            section_key,
            jsonb_agg(
                jsonb_build_object(
                    'question', aa.question_text,
                    'answers', ans.answers
                )
            ) as questions
        FROM (SELECT DISTINCT section_key, question_id, question_text FROM aggregated_answers WHERE section_key <> 'respondent_profile' AND section_key <> 'other') aa
        JOIN answers_agg ans ON aa.question_id = ans.question_id
        WHERE aa.section_key = ANY(p_sections)
        GROUP BY section_key
    )
    SELECT jsonb_object_agg(section_key, questions) INTO core_insights_data FROM questions_agg;

    IF core_insights_data IS NOT NULL THEN
        final_report_data := final_report_data || core_insights_data;
    END IF;

    -- Build Regional/Outlet Findings section
    IF 'regional_outlet_findings' = ANY(p_sections) THEN
        SELECT id INTO location_question_id
        FROM questions
        WHERE survey_id = p_survey_id AND (lower(question_text) LIKE '%state%' OR lower(question_text) LIKE '%region%' OR lower(question_text) LIKE '%lga%' OR lower(question_text) LIKE '%city%' OR lower(question_text) LIKE '%location%')
        ORDER BY
            CASE
                WHEN lower(question_text) LIKE '%state%' THEN 1
                WHEN lower(question_text) LIKE '%region%' THEN 2
                WHEN lower(question_text) LIKE '%lga%' THEN 3
                WHEN lower(question_text) LIKE '%city%' THEN 4
                WHEN lower(question_text) LIKE '%location%' THEN 5
                ELSE 6
            END
        LIMIT 1;

        IF location_question_id IS NOT NULL THEN
            WITH location_answers AS (
                SELECT survey_response_id, answer_text as location
                FROM question_responses
                WHERE question_id = location_question_id AND answer_text IS NOT NULL AND answer_text <> ''
            ),
            cross_tab_data AS (
                SELECT
                    q.id as question_id,
                    q.question_text,
                    la.location,
                    qr.answer_text,
                    count(*) as response_count
                FROM question_responses qr
                JOIN questions q ON qr.question_id = q.id
                JOIN location_answers la ON qr.survey_response_id = la.survey_response_id
                JOIN survey_responses sr ON qr.survey_response_id = sr.id
                WHERE q.survey_id = p_survey_id
                  AND sr.completed_at IS NOT NULL
                  AND q.id <> location_question_id
                  AND qr.answer_text IS NOT NULL AND qr.answer_text <> ''
                GROUP BY q.id, q.question_text, la.location, qr.answer_text
            ),
            location_agg AS (
                SELECT
                    question_id,
                    location,
                    jsonb_agg(jsonb_build_object('answer', answer_text, 'count', response_count) ORDER BY response_count DESC) as answers
                FROM cross_tab_data
                GROUP BY question_id, location
            ),
            breakdown_agg AS (
                SELECT
                    question_id,
                    jsonb_object_agg(location, answers) as breakdown
                FROM location_agg
                GROUP BY question_id
            ),
            regional_agg AS (
                SELECT jsonb_agg(
                    jsonb_build_object(
                        'question', ctd.question_text,
                        'breakdown', ba.breakdown
                    )
                ) as data
                FROM (SELECT DISTINCT question_id, question_text FROM cross_tab_data) ctd
                JOIN breakdown_agg ba ON ctd.question_id = ba.question_id
            )
            SELECT jsonb_build_object('regional_outlet_findings', data) INTO regional_findings_data FROM regional_agg;

            IF regional_findings_data IS NOT NULL THEN
                final_report_data := final_report_data || regional_findings_data;
            END IF;
        END IF;
    END IF;

    -- Clean up temporary tables
    DROP TABLE categorized_questions;
    DROP TABLE answer_counts;
    DROP TABLE aggregated_answers;

    RETURN final_report_data;
END;
$$ LANGUAGE plpgsql;