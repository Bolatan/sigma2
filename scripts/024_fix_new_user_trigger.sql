-- This script fixes the handle_new_user trigger function to correctly create a user profile
-- and associate a company. The previous implementation had a foreign key violation issue
-- because it tried to create a company linked to a profile that didn't exist yet.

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
  -- Insert the profile with a NULL company_id first to ensure the user record exists.
  INSERT INTO public.profiles (id, email, username, full_name, role, company_id)
  VALUES (
    new.id,
    new.email,
    new.raw_user_meta_data->>'username',
    new.raw_user_meta_data->>'full_name',
    (new.raw_user_meta_data->>'role')::user_role,
    NULL
  );

  -- Handle company association.
  v_company_name := new.raw_user_meta_data->>'company_name';

  IF v_company_name IS NOT NULL AND v_company_name <> '' THEN
    -- Check if the company already exists.
    SELECT id INTO v_company_id FROM public.companies WHERE name = v_company_name;

    -- If the company does not exist, create it.
    IF v_company_id IS NULL THEN
      -- This INSERT will now succeed because the profile for new.id was created above.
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

-- Since the trigger function is being replaced, there is no need to drop and recreate the trigger itself.
-- The existing trigger on auth.users will now use this updated function.
