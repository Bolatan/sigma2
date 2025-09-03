DO $$
DECLARE
  user_record RECORD;
BEGIN
  FOR user_record IN
    SELECT * FROM auth.users
  LOOP
    -- Check if a profile already exists for the user
    IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = user_record.id) THEN
      -- If no profile exists, insert one
      INSERT INTO public.profiles (id, email, username, full_name, role, company_name, company_id)
      VALUES (
        user_record.id,
        user_record.email,
        COALESCE(user_record.raw_user_meta_data ->> 'username', split_part(user_record.email, '@', 1)),
        COALESCE(user_record.raw_user_meta_data ->> 'full_name', ''),
        COALESCE((user_record.raw_user_meta_data ->> 'role')::user_role, 'client'),
        COALESCE(user_record.raw_user_meta_data ->> 'company_name', ''),
        NULL -- Setting company_id to NULL as it's safer. It can be updated later if needed.
      );
    END IF;
  END LOOP;
END $$;
