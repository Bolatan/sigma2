-- Fix for existing user bolatan@gmail.com
DO $$
DECLARE
  target_user RECORD;
BEGIN
  -- Get user from auth.users
  SELECT * INTO target_user FROM auth.users WHERE email = 'bolatan@gmail.com';

  -- If user exists in auth.users but not in profiles, insert them
  IF target_user IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = target_user.id) THEN
    INSERT INTO public.profiles (id, email, username, full_name, role, company_name, company_id)
    VALUES (
      target_user.id,
      target_user.email,
      COALESCE(target_user.raw_user_meta_data ->> 'username', split_part(target_user.email, '@', 1)),
      COALESCE(target_user.raw_user_meta_data ->> 'full_name', ''),
      'admin', -- set as admin based on existing scripts
      COALESCE(target_user.raw_user_meta_data ->> 'company_name', ''),
      NULL     -- company_id would need to be looked up if company_name exists, but for this fix, NULL is safer.
    );
  END IF;
END $$;

-- Fix for existing user aaadewunmi@yahoo.com
DO $$
DECLARE
  target_user RECORD;
BEGIN
  -- Get user from auth.users
  SELECT * INTO target_user FROM auth.users WHERE email = 'aaadewunmi@yahoo.com';

  -- If user exists in auth.users but not in profiles, insert them
  IF target_user IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = target_user.id) THEN
    INSERT INTO public.profiles (id, email, username, full_name, role, company_name, company_id)
    VALUES (
      target_user.id,
      target_user.email,
      COALESCE(target_user.raw_user_meta_data ->> 'username', split_part(target_user.email, '@', 1)),
      COALESCE(target_user.raw_user_meta_data ->> 'full_name', ''),
      'admin', -- set as admin based on existing scripts
      COALESCE(target_user.raw_user_meta_data ->> 'company_name', ''),
      NULL
    );
  END IF;
END $$;
