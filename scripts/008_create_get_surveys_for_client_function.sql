CREATE OR REPLACE FUNCTION get_surveys_for_client(p_client_id UUID)
RETURNS TABLE (
  id UUID,
  title TEXT,
  description TEXT,
  status survey_status,
  created_at TIMESTAMP WITH TIME ZONE,
  published_at TIMESTAMP WITH TIME ZONE,
  expires_at TIMESTAMP WITH TIME ZONE,
  project_id UUID,
  project_name TEXT,
  questions_count BIGINT,
  responses_count BIGINT
)
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN QUERY
  SELECT
    s.id,
    s.title,
    s.description,
    s.status,
    s.created_at,
    s.published_at,
    s.expires_at,
    s.project_id,
    p.name as project_name,
    (SELECT count(*) FROM questions WHERE survey_id = s.id) as questions_count,
    (SELECT count(*) FROM survey_responses WHERE survey_id = s.id) as responses_count
  FROM surveys s
  JOIN survey_clients sc ON s.id = sc.survey_id
  LEFT JOIN projects p ON s.project_id = p.id
  WHERE sc.client_id = p_client_id;
END;
$$;
