-- This script ensures the foreign key constraint on the 'audit_log.user_id' column
-- is explicitly named to be discoverable by PostgREST's schema cache.

BEGIN;

-- Attempt to drop the existing foreign key constraint if it exists.
-- This is done defensively to handle cases where the constraint might have been created without a specific name.
DO $$
DECLARE
  constraint_name text;
BEGIN
  SELECT conname INTO constraint_name
  FROM pg_constraint
  WHERE conrelid = 'public.audit_log'::regclass
    AND conkey = (SELECT ARRAY[attnum] FROM pg_attribute WHERE attrelid = 'public.audit_log'::regclass AND attname = 'user_id')
    AND contype = 'f'
  LIMIT 1;

  IF constraint_name IS NOT NULL THEN
    EXECUTE 'ALTER TABLE public.audit_log DROP CONSTRAINT IF EXISTS ' || quote_ident(constraint_name);
  END IF;
END;
$$;

-- Add the foreign key constraint with a specific, predictable name.
-- Using 'IF NOT EXISTS' for the constraint itself is not standard in all PostgreSQL versions,
-- so we add it to the table alteration.
ALTER TABLE public.audit_log
ADD CONSTRAINT audit_log_user_id_fkey
FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE SET NULL;

COMMIT;