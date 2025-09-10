-- This script creates and executes a function to backfill missing user profiles.
-- It is designed to fix existing users in auth.users who are missing a corresponding
-- entry in public.profiles due to a previous bug in the handle_new_user trigger.
-- This script correctly handles company creation based on company_name from user metadata.

CREATE OR REPLACE FUNCTION public.backfill_missing_profiles_20250909()
RETURNS void
LANGUAGE plpgsql
AS $$
DECLARE
  user_record RECORD;
  v_company_id UUID;
  v_company_name TEXT;
BEGIN
  -- Loop through all users in auth.users
  FOR user_record IN SELECT * FROM auth.users LOOP
    -- Check if a profile already exists for the current user
    IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = user_record.id) THEN
      -- If no profile exists, create one.
      RAISE NOTICE 'Found user without a profile: %', user_record.email;

      -- Insert the profile with a NULL company_id first to ensure the user record exists.
      INSERT INTO public.profiles (id, email, username, full_name, role, company_id)
      VALUES (
        user_record.id,
        user_record.email,
        COALESCE(user_record.raw_user_meta_data->>'username', user_record.id::text),
        COALESCE(user_record.raw_user_meta_data->>'full_name', ''),
        COALESCE((user_record.raw_user_meta_data->>'role')::user_role, 'client'),
        NULL
      );
      RAISE NOTICE 'Created initial profile for user: %', user_record.email;

      -- Now, handle the company association.
      v_company_name := user_record.raw_user_meta_data->>'company_name';

      IF v_company_name IS NOT NULL AND v_company_name <> '' THEN
        RAISE NOTICE 'User % has company name: %', user_record.email, v_company_name;
        -- Check if the company already exists.
        SELECT id INTO v_company_id FROM public.companies WHERE name = v_company_name;

        -- If the company does not exist, create it.
        IF v_company_id IS NULL THEN
          RAISE NOTICE 'Company % not found. Creating it.', v_company_name;
          -- This INSERT will now succeed because the profile for the user was created above.
          INSERT INTO public.companies (name, created_by)
          VALUES (v_company_name, user_record.id)
          RETURNING id INTO v_company_id;
          RAISE NOTICE 'Created company % with id %', v_company_name, v_company_id;
        ELSE
          RAISE NOTICE 'Found existing company % with id %', v_company_name, v_company_id;
        END IF;

        -- Update the user's profile with the correct company_id.
        UPDATE public.profiles
        SET company_id = v_company_id
        WHERE id = user_record.id;
        RAISE NOTICE 'Updated profile for user % with company id %', user_record.email, v_company_id;
      ELSE
        RAISE NOTICE 'User % has no company name.', user_record.email;
      END IF;

    END IF;
  END LOOP;
  RAISE NOTICE 'Backfill process completed.';
END;
$$;

-- Execute the function to perform the backfill
SELECT public.backfill_missing_profiles_20250909();

-- Drop the function after execution as it is no longer needed.
DROP FUNCTION public.backfill_missing_profiles_20250909();
