-- Drop the existing trigger to avoid errors
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

-- Create a new, updated function to handle new user creation
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_company_id UUID := NULL;
  raw_company_id TEXT;
BEGIN
  -- Extract company_id from metadata if it exists
  raw_company_id := NEW.raw_user_meta_data ->> 'company_id';
  IF raw_company_id IS NOT NULL THEN
    BEGIN
      v_company_id := raw_company_id::UUID;
    EXCEPTION WHEN invalid_text_representation THEN
      RAISE WARNING 'Invalid UUID format for company_id: %', raw_company_id;
      v_company_id := NULL;
    END;
  END IF;

  INSERT INTO public.profiles (id, email, username, full_name, role, company_id)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data ->> 'username', NEW.id::text),
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', ''),
    COALESCE((NEW.raw_user_meta_data ->> 'role')::user_role, 'client'),
    v_company_id
  )
  ON CONFLICT (id) DO UPDATE SET
    email = EXCLUDED.email,
    username = EXCLUDED.username,
    full_name = EXCLUDED.full_name,
    role = EXCLUDED.role,
    company_id = EXCLUDED.company_id,
    updated_at = NOW();

  RETURN NEW;
END;
$$;

-- Recreate the trigger to use the new function
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();
