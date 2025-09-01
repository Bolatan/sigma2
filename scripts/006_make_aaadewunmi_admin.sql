-- Make user aaadewunmi@yahoo.com an admin by updating their role in the profiles table.

DO $$
DECLARE
    user_uuid uuid;
BEGIN
    -- Find the user's UUID from their email in the auth.users table.
    SELECT id INTO user_uuid FROM auth.users WHERE email = 'aaadewunmi@yahoo.com';

    IF user_uuid IS NOT NULL THEN
        -- Insert a new profile or update the existing one on conflict.
        INSERT INTO public.profiles (id, username, email, full_name, role)
        VALUES (user_uuid, 'aaadewunmi', 'aaadewunmi@yahoo.com', 'Aaadewunmi', 'admin')
        ON CONFLICT (id) DO UPDATE
        SET
            role = 'admin',
            updated_at = NOW();
        RAISE NOTICE 'User aaadewunmi@yahoo.com is now an admin.';
    ELSE
        -- If the user is not found in auth.users, raise a notice.
        RAISE NOTICE 'User with email aaadewunmi@yahoo.com not found in auth.users. Please create the user first.';
    END IF;
END $$;
