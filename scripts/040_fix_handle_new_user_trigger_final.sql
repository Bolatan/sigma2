-- This script corrects the handle_new_user trigger to be more robust.
-- It ensures that a profile is created or updated for a new user,
-- correctly associating them with a company if one is provided in the metadata.
-- It also handles cases where a profile might already exist to prevent errors.

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_company_id UUID;
  v_role user_role;
  v_username TEXT;
  v_full_name TEXT;
BEGIN
  -- Safely extract metadata. If company_id is missing or invalid, it will be NULL.
  BEGIN
    v_company_id := (new.raw_user_meta_data->>'company_id')::UUID;
  EXCEPTION WHEN OTHERS THEN
    v_company_id := NULL;
  END;

  v_role := COALESCE((new.raw_user_meta_data->>'role')::user_role, 'client'::user_role);
  v_username := new.raw_user_meta_data->>'username';
  v_full_name := new.raw_user_meta_data->>'full_name';

  -- Use an UPSERT operation (ON CONFLICT) to prevent errors if the profile already exists.
  -- This makes the trigger more robust.
  INSERT INTO public.profiles (id, email, username, full_name, role, company_id)
  VALUES (
    new.id,
    new.email,
    v_username,
    v_full_name,
    v_role,
    v_company_id
  )
  ON CONFLICT (id) DO UPDATE SET
    email = EXCLUDED.email,
    username = EXCLUDED.username,
    full_name = EXCLUDED.full_name,
    role = EXCLUDED.role,
    company_id = EXCLUDED.company_id,
    updated_at = NOW();

  RETURN new;
END;
$$;

-- Since the trigger itself is not changing (it still fires on the same event),
-- we only need to redefine the function. The existing trigger will use the new function definition.
-- No need to DROP and CREATE TRIGGER.