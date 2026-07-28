-- This script fixes a critical bug in the handle_new_user trigger function.
-- If raw_user_meta_data lacks a 'role' key, casting it to user_role results in NULL.
-- Since public.profiles.role has a NOT NULL constraint, this causes a 23502 error
-- (violates not-null constraint) when inserting the user profile.
-- Adding a COALESCE fallback to 'client'::user_role ensures the query succeeds.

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
  -- Use the user's ID as a fallback if the username is not provided.
  v_username := COALESCE(new.raw_user_meta_data->>'username', new.id::text);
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
