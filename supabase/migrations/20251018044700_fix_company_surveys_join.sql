CREATE OR REPLACE FUNCTION get_companies_with_details()
RETURNS TABLE (
    id uuid,
    name text,
    created_at timestamptz,
    clients jsonb,
    surveys jsonb
) AS $$
BEGIN
    RETURN QUERY
    WITH company_clients AS (
        SELECT
            p.company_id,
            jsonb_agg(jsonb_build_object('id', p.id, 'full_name', p.full_name, 'email', p.email)) AS clients
        FROM
            profiles p
        WHERE p.role = 'client'
        GROUP BY
            p.company_id
    ),
    company_surveys_agg AS (
      SELECT
          cs.company_id,
          jsonb_agg(jsonb_build_object('id', s.id, 'title', s.title)) AS surveys
      FROM
          company_surveys cs
      JOIN
          surveys s ON cs.survey_id = s.id
      GROUP BY
          cs.company_id
    )
    SELECT
        c.id,
        c.name,
        c.created_at,
        COALESCE(cc.clients, '[]'::jsonb) AS clients,
        COALESCE(csa.surveys, '[]'::jsonb) AS surveys
    FROM
        companies c
    LEFT JOIN
        company_clients cc ON c.id = cc.company_id
    LEFT JOIN
        company_surveys_agg csa ON c.id = csa.company_id
    ORDER BY
        c.name;
END;
$$ LANGUAGE plpgsql SECURITY INVOKER;