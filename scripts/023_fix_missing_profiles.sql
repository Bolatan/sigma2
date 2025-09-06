-- This script creates and executes a function to fix existing users in auth.users
-- who are missing a corresponding entry in public.profiles.

CREATE OR REPLACE FUNCTION public.backfill_missing_profiles_v2()
RETURNS void
LANGUAGE plpgsql
AS $$
DECLARE
  user_record RECORD;
  v_company_id UUID;
  raw_company_id TEXT;
BEGIN
  -- Loop through all users in auth.users
  FOR user_record IN SELECT * FROM auth.users LOOP
    -- Check if a profile already exists for the current user
    IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = user_record.id) THEN
      -- If no profile exists, create one

      -- Reset company_id for each user
      v_company_id := NULL;
      raw_company_id := user_record.raw_user_meta_data ->> 'company_id';

      IF raw_company_id IS NOT NULL THEN
        BEGIN
          v_company_id := raw_company_id::UUID;
        EXCEPTION WHEN invalid_text_representation THEN
          RAISE WARNING 'Invalid UUID format for company_id: % for user: %', raw_company_id, user_record.email;
          v_company_id := NULL;
        END;
      END IF;

      INSERT INTO public.profiles (id, email, username, full_name, role, company_id)
      VALUES (
        user_record.id,
        user_record.email,
        COALESCE(user_record.raw_user_meta_data ->> 'username', user_record.id::text),
        COALESCE(user_record.raw_user_meta_data ->> 'full_name', ''),
        COALESCE((user_record.raw_user_meta_data ->> 'role')::user_role, 'client'),
        v_company_id
      );
      RAISE NOTICE 'Created missing profile for user: %', user_record.email;
    END IF;
  END LOOP;
END;
$$;

-- Execute the function to perform the backfill
SELECT public.backfill_missing_profiles_v2();

-- Optional: Drop the function after execution if it's no longer needed
DROP FUNCTION public.backfill_missing_profiles_v2();
