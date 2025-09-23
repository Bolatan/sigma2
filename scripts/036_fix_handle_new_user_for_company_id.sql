-- This script fixes the handle_new_user trigger function to correctly handle
-- company assignment by using a direct company_id from metadata.

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_company_id UUID;
BEGIN
  -- Extract company_id from the user metadata.
  -- The '->>' operator returns text, so we cast it to UUID.
  -- If the key doesn't exist or is not a valid UUID, this will result in an error,
  -- which is desired behavior to enforce data integrity.
  v_company_id := (new.raw_user_meta_data->>'company_id')::UUID;

  -- Insert the profile with the provided company_id (which can be NULL if not in metadata).
  INSERT INTO public.profiles (id, email, username, full_name, role, company_id)
  VALUES (
    new.id,
    new.email,
    new.raw_user_meta_data->>'username',
    new.raw_user_meta_data->>'full_name',
    (new.raw_user_meta_data->>'role')::user_role,
    v_company_id
  );

  RETURN new;
END;
$$;
