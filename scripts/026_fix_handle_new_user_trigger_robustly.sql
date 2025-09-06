-- This script fixes the handle_new_user trigger function to be more robust.
-- It uses COALESCE to provide default values for username, full_name, and role
-- if they are missing from the user's metadata, preventing the trigger from failing
-- and ensuring a profile is always created for new users.

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_company_id UUID;
  v_company_name TEXT;
BEGIN
  -- Insert the profile with default values and a NULL company_id first.
  INSERT INTO public.profiles (id, email, username, full_name, role, company_id)
  VALUES (
    new.id,
    new.email,
    COALESCE(new.raw_user_meta_data->>'username', new.id::text),
    COALESCE(new.raw_user_meta_data->>'full_name', ''),
    COALESCE((new.raw_user_meta_data->>'role')::user_role, 'client'),
    NULL
  );

  -- Handle company association.
  v_company_name := new.raw_user_meta_data->>'company_name';

  IF v_company_name IS NOT NULL AND v_company_name <> '' THEN
    -- Check if the company already exists.
    SELECT id INTO v_company_id FROM public.companies WHERE name = v_company_name;

    -- If the company does not exist, create it.
    IF v_company_id IS NULL THEN
      INSERT INTO public.companies (name, created_by)
      VALUES (v_company_name, new.id)
      RETURNING id INTO v_company_id;
    END IF;

    -- Update the user's profile with the correct company_id.
    UPDATE public.profiles
    SET company_id = v_company_id
    WHERE id = new.id;
  END IF;

  RETURN new;
END;
$$;
