create or replace function get_audit_logs()
returns table (
  "timestamp" timestamptz,
  event_message text
) as $$
begin
  return query
  select
    t.log_time as "timestamp",
    t.message as event_message
  from
    pg_catalog.pg_log as t
  where
    t.message like 'AUDIT:%'
  order by
    t.log_time desc
  limit 100;
end;
$$ language plpgsql security definer;
