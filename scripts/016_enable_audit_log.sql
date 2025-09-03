-- Enable the pgaudit extension if it's not already enabled.
create extension if not exists pgaudit with schema extensions;

-- Configure pgaudit to log all read, write, role, and ddl operations.
-- This provides a comprehensive audit trail.
alter role postgres set pgaudit.log = 'read, write, role, ddl';
