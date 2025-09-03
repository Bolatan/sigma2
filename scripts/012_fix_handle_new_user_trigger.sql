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
  v_company_id UUID;
BEGIN
  -- First, insert the user's profile, but without the company_id yet
  INSERT INTO public.profiles (id, email, username, full_name, role, company_name)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data ->> 'username', NEW.id::text),
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', ''),
    COALESCE((NEW.raw_user_meta_data ->> 'role')::user_role, 'client'),
    COALESCE(NEW.raw_user_meta_data ->> 'company_name', '')
  )
  ON CONFLICT (id) DO UPDATE SET
    email = EXCLUDED.email,
    username = EXCLUDED.username,
    full_name = EXCLUDED.full_name,
    role = EXCLUDED.role,
    company_name = EXCLUDED.company_name,
    updated_at = NOW();

  -- If company_name is provided, find or create the company
  IF NEW.raw_user_meta_data ->> 'company_name' IS NOT NULL AND (NEW.raw_user_meta_data ->> 'company_name') <> '' THEN
    -- Check if company exists
    SELECT id INTO v_company_id
    FROM public.companies
    WHERE name = NEW.raw_user_meta_data ->> 'company_name';

    -- If company does not exist, create it
    IF v_company_id IS NULL THEN
      INSERT INTO public.companies (name, created_by)
      VALUES (NEW.raw_user_meta_data ->> 'company_name', NEW.id)
      RETURNING id INTO v_company_id;
    END IF;

    -- Now that the company is guaranteed to exist, update the profile with the company_id
    UPDATE public.profiles
    SET company_id = v_company_id
    WHERE id = NEW.id;
  END IF;

  RETURN NEW;
END;
$$;

-- Recreate the trigger to use the new function
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();
