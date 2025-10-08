-- Placeholder for the new survey analytics function
CREATE OR REPLACE FUNCTION get_survey_analytics(p_survey_id UUID)
RETURNS JSONB AS $$
DECLARE
    analytics_data JSONB;
    total_responses INT;
BEGIN
    -- Get total number of responses for percentage calculations
    SELECT count(*) INTO total_responses FROM survey_responses WHERE survey_id = p_survey_id;

    -- If there are no responses, return early
    IF total_responses = 0 THEN
        RETURN jsonb_build_object(
            'survey_id', p_survey_id,
            'total_responses', 0,
            'message', 'No responses for this survey yet.'
        );
    END IF;

    WITH all_questions AS (
        SELECT
            id,
            question_text,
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
    aggregated_responses AS (
        SELECT
            q.id AS question_id,
            q.question_text,
            q.demographic_type,
            q.insight_type,
            qr.answer_text,
            count(qr.id) AS response_count
        FROM question_responses qr
        JOIN survey_responses sr ON qr.survey_response_id = sr.id
        JOIN all_questions q ON qr.question_id = q.id
        WHERE sr.survey_id = p_survey_id AND qr.answer_text IS NOT NULL AND qr.answer_text <> ''
        GROUP BY q.id, q.question_text, q.demographic_type, q.insight_type, qr.answer_text
    )
    SELECT
        jsonb_build_object(
            'survey_id', p_survey_id,
            'total_responses', total_responses,
            'respondent_profile', (
                SELECT jsonb_object_agg(
                    demographic_type,
                    jsonb_agg(
                        jsonb_build_object(
                            'answer', answer_text,
                            'count', response_count,
                            'percentage', round((response_count::decimal / total_responses) * 100, 2)
                        )
                    )
                )
                FROM aggregated_responses
                WHERE demographic_type <> 'Other'
                GROUP BY demographic_type
            ),
            'core_insights', (
                 SELECT jsonb_object_agg(
                    insight_type,
                    jsonb_agg(DISTINCT
                        jsonb_build_object(
                            'question', question_text,
                            'answers', (
                                SELECT jsonb_agg(
                                    jsonb_build_object(
                                        'answer', answer_text,
                                        'count', response_count,
                                        'percentage', round((response_count::decimal / total_responses) * 100, 2)
                                    )
                                )
                                FROM aggregated_responses ar_inner
                                WHERE ar_inner.question_id = ar.question_id
                            )
                        )
                    )
                )
                FROM (SELECT DISTINCT question_id, question_text, insight_type FROM aggregated_responses WHERE insight_type <> 'Other') ar
                GROUP BY insight_type
            )
        )
    INTO analytics_data;

    RETURN analytics_data;
END;
$$ LANGUAGE plpgsql;