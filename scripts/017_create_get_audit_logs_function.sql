create or replace function get_audit_logs()
returns table (
  timestamp timestamptz,
  event_message text
) as $$
begin
  return query
  select
    t.timestamp,
    t.event_message
  from
    pg_catalog.pg_log as t
  where
    t.message like 'AUDIT:%'
  order by
    t.timestamp desc
  limit 100;
end;
$$ language plpgsql;
