-- This script creates and executes a function to fix existing users in auth.users
-- who are missing a corresponding entry in public.profiles.

CREATE OR REPLACE FUNCTION public.backfill_missing_profiles()
RETURNS void
LANGUAGE plpgsql
AS $$
DECLARE
  user_record RECORD;
BEGIN
  -- Loop through all users in auth.users
  FOR user_record IN SELECT * FROM auth.users LOOP
    -- Check if a profile already exists for the current user
    IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = user_record.id) THEN
      -- If no profile exists, insert one
      INSERT INTO public.profiles (id, email, username, full_name, role, company_name, company_id)
      VALUES (
        user_record.id,
        user_record.email,
        -- Generate a username from the email, or use the id if email is null
        COALESCE(split_part(user_record.email, '@', 1), user_record.id::text),
        -- Use full_name from metadata if available, otherwise empty string
        COALESCE(user_record.raw_user_meta_data ->> 'full_name', ''),
        -- Default role to 'client', as it's the most common non-privileged role
        'client',
        -- Use company_name from metadata if available, otherwise empty string
        COALESCE(user_record.raw_user_meta_data ->> 'company_name', ''),
        -- company_id can be left NULL for now.
        -- A more advanced script could try to look it up from the companies table.
        NULL
      );
      RAISE NOTICE 'Created missing profile for user: %', user_record.email;
    END IF;
  END LOOP;
END;
$$;

-- Execute the function to perform the backfill
SELECT public.backfill_missing_profiles();

-- Optional: Drop the function after execution if it's no longer needed
-- DROP FUNCTION public.backfill_missing_profiles();
