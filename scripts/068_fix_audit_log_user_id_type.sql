-- Drop the foreign key constraint on the user_id column
ALTER TABLE public.audit_log
DROP CONSTRAINT IF EXISTS audit_log_user_id_fkey;

-- Alter the user_id column type to TEXT
ALTER TABLE public.audit_log
ALTER COLUMN user_id TYPE TEXT;