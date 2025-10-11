-- Refactored survey analytics function to avoid nested aggregates
CREATE OR REPLACE FUNCTION get_survey_analytics(p_survey_id UUID)
RETURNS JSONB AS $$
DECLARE
    analytics_data JSONB;
    total_responses INT;
BEGIN
    -- Get total number of responses for percentage calculations
    SELECT count(*) INTO total_responses FROM survey_responses WHERE survey_id = p_survey_id AND status = 'completed';

    -- If there are no responses, return early
    IF total_responses = 0 THEN
        RETURN jsonb_build_object(
            'survey_id', p_survey_id,
            'total_responses', 0,
            'message', 'No completed responses for this survey yet.'
        );
    END IF;

    WITH all_questions AS (
        SELECT
            id,
            question_text,
            question_type,
            options,
            CASE
                WHEN lower(question_text) LIKE ANY (ARRAY['%location%', '%state%', '%city%']) THEN 'Location'
                WHEN lower(question_text) LIKE '%gender%' THEN 'Gender'
                WHEN lower(question_text) LIKE '%age%' THEN 'Age'
                WHEN lower(question_text) LIKE '%occupation%' THEN 'Occupation'
                WHEN lower(question_text) LIKE '%income%' THEN 'Income'
                WHEN lower(question_text) LIKE '%outlet type%' THEN 'Outlet Type'
                ELSE 'Other'
            END AS demographic_type,
            CASE
                WHEN lower(question_text) LIKE ANY (ARRAY['%brand awareness%', '%aided awareness%', '%unaided awareness%']) THEN 'Brand Awareness & Perception'
                WHEN lower(question_text) LIKE ANY (ARRAY['%brand perception%', '%brand image%']) THEN 'Brand Awareness & Perception'
                WHEN lower(question_text) LIKE ANY (ARRAY['%brand usage%', '%purchase behavior%', '%frequency%']) THEN 'Brand Usage & Purchase Behavior'
                WHEN lower(question_text) LIKE ANY (ARRAY['%nps%', '%net promoter score%', '%csat%', '%customer satisfaction%', '%ces%', '%customer effort score%']) THEN 'Customer Satisfaction & Loyalty'
                WHEN lower(question_text) LIKE ANY (ARRAY['%challenges%', '%improvement%', '%pain points%']) THEN 'Challenges & Improvement Opportunities'
                WHEN lower(question_text) LIKE ANY (ARRAY['%outlet dynamics%', '%channel performance%']) THEN 'Outlet Dynamics'
                WHEN lower(question_text) LIKE ANY (ARRAY['%stocking%', '%restocking%', '%inventory%']) THEN 'Product Stocking & Restocking'
                WHEN lower(question_text) LIKE ANY (ARRAY['%supply method%', '%distributor%', '%delivery%']) THEN 'Supply Methods & Barriers'
                WHEN lower(question_text) LIKE ANY (ARRAY['%trade margin%', '%pricing%', '%markup%']) THEN 'Trade Margins & Pricing'
                WHEN lower(question_text) LIKE ANY (ARRAY['%customer lifecycle%', '%onboarding%', '%training%', '%support%']) THEN 'Trade Customer Lifecycle & Support'
                WHEN lower(question_text) LIKE ANY (ARRAY['%drivers of purchase%', '%decision factors%']) THEN 'Drivers of Purchase'
                WHEN lower(question_text) LIKE ANY (ARRAY['%marketing channels%', '%awareness source%']) THEN 'Marketing Channels & Awareness Sources'
                ELSE 'Other'
            END AS insight_type
        FROM questions
        WHERE survey_id = p_survey_id
    ),
    -- First, aggregate individual answer counts
    aggregated_responses AS (
        SELECT
            q.id AS question_id,
            qr.answer_text,
            count(qr.id) AS response_count
        FROM question_responses qr
        JOIN survey_responses sr ON qr.survey_response_id = sr.id
        JOIN all_questions q ON qr.question_id = q.id
        WHERE sr.survey_id = p_survey_id AND sr.status = 'completed' AND qr.answer_text IS NOT NULL AND qr.answer_text <> ''
        GROUP BY q.id, qr.answer_text
    ),
    -- Second, build the JSON object for each answer and aggregate them into an array for each question
    question_answers AS (
        SELECT
            ar.question_id,
            jsonb_agg(
                jsonb_build_object(
                    'answer', ar.answer_text,
                    'count', ar.response_count,
                    'percentage', round((ar.response_count::decimal / NULLIF(SUM(ar.response_count) OVER (PARTITION BY ar.question_id), 0)) * 100, 2),
                    'total_percentage', round((ar.response_count::decimal / total_responses) * 100, 2)
                )
            ) AS answers
        FROM aggregated_responses ar
        GROUP BY ar.question_id
    ),
    -- Third, build the JSON object for each question, including its aggregated answers
    question_details AS (
        SELECT
            q.insight_type,
            q.demographic_type,
            jsonb_build_object(
                'question', q.question_text,
                'answers', COALESCE(qa.answers, '[]'::jsonb)
            ) AS question_data
        FROM all_questions q
        LEFT JOIN question_answers qa ON q.id = qa.question_id
    ),
    -- Finally, aggregate respondent profile data
    respondent_profile_agg AS (
        SELECT
            qd.demographic_type,
            -- Here we aggregate the question_data which now contains pre-aggregated answers
            jsonb_agg(qd.question_data) as questions
        FROM question_details qd
        WHERE qd.demographic_type <> 'Other'
        GROUP BY qd.demographic_type
    ),
    -- And aggregate core insights data
    core_insights_agg AS (
        SELECT
            qd.insight_type,
            jsonb_agg(qd.question_data) as questions
        FROM question_details qd
        WHERE qd.insight_type <> 'Other'
        GROUP BY qd.insight_type
    )
    SELECT
        jsonb_build_object(
            'survey_id', p_survey_id,
            'total_responses', total_responses,
            'respondent_profile', (SELECT jsonb_object_agg(demographic_type, questions) FROM respondent_profile_agg),
            'core_insights', (SELECT jsonb_object_agg(insight_type, questions) FROM core_insights_agg)
        )
    INTO analytics_data;

    RETURN analytics_data;
END;
$$ LANGUAGE plpgsql;