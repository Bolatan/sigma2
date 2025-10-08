-- This script adds an explicitly named foreign key constraint to the audit_log table.
-- This helps PostgREST's schema cache to reliably detect the relationship,
-- which can resolve issues with embedded resource queries.

DO $$
DECLARE
  constraint_name text;
BEGIN
  -- Find the name of the foreign key constraint on the 'user_id' column.
  -- This is necessary because the original constraint was created without a specific name.
  SELECT conname INTO constraint_name
  FROM pg_constraint
  WHERE conrelid = 'public.audit_log'::regclass
    AND conkey = (SELECT ARRAY[attnum] FROM pg_attribute WHERE attrelid = 'public.audit_log'::regclass AND attname = 'user_id')
    AND contype = 'f'
  LIMIT 1; -- Ensure we only get one, just in case.

  -- If a constraint was found, drop it.
  IF constraint_name IS NOT NULL THEN
    EXECUTE 'ALTER TABLE public.audit_log DROP CONSTRAINT ' || quote_ident(constraint_name);
  END IF;
END;
$$;

-- Add the foreign key constraint with a specific, predictable name.
ALTER TABLE public.audit_log
ADD CONSTRAINT audit_log_user_id_fkey
FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE SET NULL;