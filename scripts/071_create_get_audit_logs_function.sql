CREATE OR REPLACE FUNCTION get_audit_logs_with_user_data()
RETURNS TABLE (
  id UUID,
  created_at TIMESTAMPTZ,
  action TEXT,
  details JSONB,
  profiles JSON
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    al.id,
    al.created_at,
    al.action,
    al.details,
    json_build_object(
      'full_name', p.full_name,
      'email', p.email
    ) AS profiles
  FROM
    public.audit_log al
  LEFT JOIN
    public.profiles p ON al.user_id = p.id::TEXT
  ORDER BY
    al.created_at DESC
  LIMIT 100;
END;
$$ LANGUAGE plpgsql;