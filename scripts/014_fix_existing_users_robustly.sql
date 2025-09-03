-- Robust fix for existing user bolatan@gmail.com
DO $$
DECLARE
  target_user RECORD;
  base_username TEXT;
  final_username TEXT;
  username_exists BOOLEAN;
BEGIN
  -- Get user from auth.users
  SELECT * INTO target_user FROM auth.users WHERE email = 'bolatan@gmail.com';

  -- If user exists in auth.users but not in profiles, insert them
  IF target_user IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = target_user.id) THEN

    base_username := COALESCE(target_user.raw_user_meta_data ->> 'username', split_part(target_user.email, '@', 1));
    final_username := base_username;

    -- Check for username collision and append random chars if needed
    LOOP
      SELECT EXISTS(SELECT 1 FROM public.profiles WHERE username = final_username) INTO username_exists;
      EXIT WHEN NOT username_exists;
      final_username := base_username || '_' || substr(gen_random_uuid()::text, 1, 4);
    END LOOP;

    INSERT INTO public.profiles (id, email, username, full_name, role, company_name, company_id)
    VALUES (
      target_user.id,
      target_user.email,
      final_username,
      COALESCE(target_user.raw_user_meta_data ->> 'full_name', ''),
      'admin',
      COALESCE(target_user.raw_user_meta_data ->> 'company_name', ''),
      NULL
    );
  END IF;
END $$;

-- Robust fix for existing user aaadewunmi@yahoo.com
DO $$
DECLARE
  target_user RECORD;
  base_username TEXT;
  final_username TEXT;
  username_exists BOOLEAN;
BEGIN
  -- Get user from auth.users
  SELECT * INTO target_user FROM auth.users WHERE email = 'aaadewunmi@yahoo.com';

  -- If user exists in auth.users but not in profiles, insert them
  IF target_user IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = target_user.id) THEN

    base_username := COALESCE(target_user.raw_user_meta_data ->> 'username', split_part(target_user.email, '@', 1));
    final_username := base_username;

    -- Check for username collision and append random chars if needed
    LOOP
      SELECT EXISTS(SELECT 1 FROM public.profiles WHERE username = final_username) INTO username_exists;
      EXIT WHEN NOT username_exists;
      final_username := base_username || '_' || substr(gen_random_uuid()::text, 1, 4);
    END LOOP;

    INSERT INTO public.profiles (id, email, username, full_name, role, company_name, company_id)
    VALUES (
      target_user.id,
      target_user.email,
      final_username,
      COALESCE(target_user.raw_user_meta_data ->> 'full_name', ''),
      'admin',
      COALESCE(target_user.raw_user_meta_data ->> 'company_name', ''),
      NULL
    );
  END IF;
END $$;
