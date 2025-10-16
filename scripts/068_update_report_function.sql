-- This script enhances the get_custom_report_data function.
-- It adds more detailed metrics to the 'study_overview' section of the report,
-- including the total number of questions, the count of completed responses,
-- the survey's current status, and the calculated completion rate.
-- This ensures that exported reports contain the same level of summary detail
-- as the online survey results page, providing a more comprehensive overview.

CREATE OR REPLACE FUNCTION get_custom_report_data(
    p_survey_id UUID,
    p_sections TEXT[]
)
RETURNS JSONB AS $$
DECLARE
    final_report_data JSONB := '{}'::jsonb;
    core_insights_data JSONB;
    respondent_profile_data JSONB;
    study_overview_data JSONB;
    regional_findings_data JSONB;
    location_question_id UUID;
    total_responses INT;
    completed_responses INT;
    total_questions INT;
    completion_rate NUMERIC;
    survey_info RECORD;
BEGIN
    -- Get basic survey info and response counts
    SELECT
        s.title,
        s.description,
        s.created_at,
        s.status,
        c.name as company_name,
        (SELECT COUNT(*) FROM questions WHERE survey_id = s.id) as question_count,
        (SELECT COUNT(*) FROM survey_responses WHERE survey_id = s.id) as total_response_count,
        (SELECT COUNT(*) FROM survey_responses WHERE survey_id = s.id AND completed_at IS NOT NULL) as completed_response_count
    INTO survey_info
    FROM surveys s
    LEFT JOIN companies c ON s.company_id = c.id
    WHERE s.id = p_survey_id;

    total_questions := survey_info.question_count;
    total_responses := survey_info.total_response_count;
    completed_responses := survey_info.completed_response_count;

    IF total_responses > 0 THEN
        completion_rate := (completed_responses::decimal / total_responses) * 100;
    ELSE
        completion_rate := 0;
    END IF;


    -- Section: Study Overview
    IF 'study_overview' = ANY(p_sections) THEN
        study_overview_data := jsonb_build_object(
            'study_overview', jsonb_build_object(
                'project_name', survey_info.title,
                'background', survey_info.description,
                'objectives', 'To be defined', -- Placeholder
                'methodology', 'Online Survey', -- Placeholder
                'total_responses', total_responses,
                'company_name', survey_info.company_name,
                'total_questions', total_questions,
                'completed_responses', completed_responses,
                'completion_rate', completion_rate,
                'status', survey_info.status
            )
        );
        final_report_data := final_report_data || study_overview_data;
    END IF;

    -- If no responses, no need to process further data-heavy sections
    IF total_responses = 0 THEN
        RETURN final_report_data || jsonb_build_object('message', 'No responses for this survey yet.');
    END IF;

    -- Create a temporary table to hold pre-aggregated data with percentages
    CREATE TEMP TABLE pre_aggregated_answers AS
    WITH categorized_questions AS (
        SELECT
            id,
            question_text,
            CASE
                WHEN lower(question_text) LIKE ANY (ARRAY['%location%', '%state%', '%city%', '%region%']) THEN 'respondent_profile'
                WHEN lower(question_text) LIKE ANY (ARRAY['%gender%', '%sex%']) THEN 'respondent_profile'
                WHEN lower(question_text) LIKE ANY (ARRAY['%age%', '%old are you%']) THEN 'respondent_profile'
                WHEN lower(question_text) LIKE ANY (ARRAY['%occupation%', '%job%']) THEN 'respondent_profile'
                WHEN lower(question_text) LIKE ANY (ARRAY['%income%', '%earn%']) THEN 'respondent_profile'
                WHEN lower(question_text) LIKE ANY (ARRAY['%outlet type%', '%shop type%']) THEN 'respondent_profile'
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
        WHERE survey_id = p_survey_id
    ),
    aggregated_counts AS (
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
        GROUP BY cq.section_key, cq.id, cq.question_text, qr.answer_text
    ),
    total_counts AS (
        SELECT
            question_id,
            SUM(answer_count) as total_question_responses
        FROM aggregated_counts
        GROUP BY question_id
    )
    SELECT
        ac.section_key,
        ac.question_id,
        ac.question_text,
        ac.answer_text,
        ac.answer_count,
        round((ac.answer_count::decimal / NULLIF(tc.total_question_responses, 0)) * 100, 2) as percentage
    FROM aggregated_counts ac
    JOIN total_counts tc ON ac.question_id = tc.question_id;

    -- This block handles all sections EXCEPT respondent_profile
    WITH pre_aggregated_questions AS (
        SELECT
            question_id,
            COALESCE(jsonb_agg(
                jsonb_build_object(
                    'answer', answer_text,
                    'count', answer_count,
                    'percentage', percentage
                ) ORDER BY answer_count DESC
            ), '[]'::jsonb) as answers
        FROM pre_aggregated_answers
        GROUP BY question_id
    ),
    questions_by_section AS (
        SELECT
            agg.section_key,
            COALESCE(jsonb_agg(
                jsonb_build_object(
                    'question', agg.question_text,
                    'answers', paq.answers
                )
            ), '[]'::jsonb) AS questions_json
        FROM (SELECT DISTINCT section_key, question_id, question_text FROM pre_aggregated_answers) AS agg
        JOIN pre_aggregated_questions paq ON agg.question_id = paq.question_id
        WHERE agg.section_key <> 'other'
          AND agg.section_key <> 'respondent_profile'
          AND agg.section_key = ANY(p_sections)
        GROUP BY agg.section_key
    )
    SELECT COALESCE(jsonb_object_agg(section_key, questions_json), '{}'::jsonb)
    INTO core_insights_data
    FROM questions_by_section;

    -- This block specifically handles respondent_profile
    IF 'respondent_profile' = ANY(p_sections) THEN
        WITH pre_aggregated_questions AS (
          SELECT
            question_id,
            COALESCE(jsonb_agg(
                jsonb_build_object(
                    'answer', answer_text,
                    'count', answer_count,
                    'percentage', percentage
                ) ORDER BY answer_count DESC
            ), '[]'::jsonb) as answers
          FROM pre_aggregated_answers
          WHERE section_key = 'respondent_profile'
          GROUP BY question_id
        )
        SELECT jsonb_build_object(
            'respondent_profile',
            COALESCE(jsonb_agg(
                jsonb_build_object(
                    'question', agg.question_text,
                    'answers', paq.answers
                ) ORDER BY agg.question_text
            ), '[]'::jsonb)
        )
        INTO respondent_profile_data
        FROM (
            SELECT DISTINCT question_id, question_text
            FROM pre_aggregated_answers
            WHERE section_key = 'respondent_profile'
        ) AS agg
        JOIN pre_aggregated_questions paq ON agg.question_id = paq.question_id;
    END IF;

    -- Section: Regional and Outlet-Level Findings
    IF 'regional_outlet_findings' = ANY(p_sections) THEN
        -- 1. Find a suitable location question ID, with a preference order.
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

        -- 2. If a location question is found, build the cross-tabulation data.
        IF location_question_id IS NOT NULL THEN
            WITH location_answers AS (
                SELECT survey_response_id, answer_text as location
                FROM question_responses
                WHERE question_id = location_question_id AND answer_text IS NOT NULL AND answer_text <> ''
            ),
            regional_data AS (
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
                  AND q.id <> location_question_id -- Exclude the location question itself
                  AND qr.answer_text IS NOT NULL AND qr.answer_text <> ''
                GROUP BY q.id, q.question_text, la.location, qr.answer_text
            ),
            answers_by_location AS (
                SELECT
                    question_id,
                    location,
                    COALESCE(jsonb_agg(jsonb_build_object('answer', answer_text, 'count', response_count) ORDER BY response_count DESC), '[]'::jsonb) as answers
                FROM regional_data
                GROUP BY question_id, location
            ),
            breakdown_by_question AS (
                SELECT
                    question_id,
                    COALESCE(jsonb_object_agg(location, answers ORDER BY location), '{}'::jsonb) as breakdown
                FROM answers_by_location
                GROUP BY question_id
            )
            -- 3. Aggregate this data into the final JSON structure for the section.
            SELECT jsonb_build_object(
                'regional_outlet_findings', COALESCE(jsonb_agg(
                    jsonb_build_object(
                        'question', q.question_text,
                        'breakdown', b.breakdown
                    )
                ), '[]'::jsonb)
            )
            INTO regional_findings_data
            FROM breakdown_by_question b
            JOIN (SELECT DISTINCT id, question_text FROM questions WHERE survey_id = p_survey_id) q ON b.question_id = q.id;
        END IF;
    END IF;

    -- Merge all parts together
    IF core_insights_data IS NOT NULL THEN
        final_report_data := final_report_data || core_insights_data;
    END IF;
    IF respondent_profile_data IS NOT NULL THEN
        final_report_data := final_report_data || respondent_profile_data;
    END IF;
    IF regional_findings_data IS NOT NULL THEN
        final_report_data := final_report_data || regional_findings_data;
    END IF;

    -- Drop the temporary table
    DROP TABLE pre_aggregated_answers;

    RETURN final_report_data;
END;
$$ LANGUAGE plpgsql;