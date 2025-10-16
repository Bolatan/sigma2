CREATE OR REPLACE FUNCTION get_companies_with_details()
RETURNS TABLE (
  id UUID,
  name TEXT,
  created_at TIMESTAMPTZ,
  clients JSONB,
  surveys JSONB
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    c.id,
    c.name,
    c.created_at,
    COALESCE(
      (
        SELECT jsonb_agg(
          jsonb_build_object(
            'id', p.id,
            'full_name', p.full_name,
            'email', p.email
          )
        )
        FROM profiles p
        WHERE p.company_id = c.id
      ),
      '[]'::jsonb
    ) AS clients,
    COALESCE(
      (
        SELECT jsonb_agg(
          jsonb_build_object(
            'id', s.id,
            'title', s.title
          )
        )
        FROM surveys s
        JOIN company_surveys cs ON cs.survey_id = s.id
        WHERE cs.company_id = c.id
      ),
      '[]'::jsonb
    ) AS surveys
  FROM
    companies c
  GROUP BY
    c.id;
END;
$$ LANGUAGE plpgsql SECURITY INVOKER;