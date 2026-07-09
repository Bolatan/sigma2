-- Create a default admin user and their profile automatically.
-- This script is designed to be idempotent and safe to run multiple times.

DO $$
DECLARE
    admin_email TEXT := 'admin@marketingsurvey.com';
    admin_pass TEXT := 'Ogbogbo123$'; -- This should be a secure password.
    admin_user_id UUID;
BEGIN
    -- Ensure the pgcrypto extension is enabled for password hashing
    CREATE EXTENSION IF NOT EXISTS pgcrypto;

    -- Check if the user already exists in auth.users
    SELECT id INTO admin_user_id FROM auth.users WHERE email = admin_email;

    -- If the user does not exist, create them
    IF admin_user_id IS NULL THEN
        -- Insert the new user into auth.users
        -- Removed confirmed_at as it is a generated column
        INSERT INTO auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, recovery_token, recovery_sent_at, last_sign_in_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, email_change, email_change_sent_at)
        VALUES (
            '00000000-0000-0000-0000-000000000000',
            gen_random_uuid(),
            'authenticated',
            'authenticated',
            admin_email,
            crypt(admin_pass, gen_salt('bf')),
            NOW(),
            '',
            NULL,
            NULL,
            '{"provider":"email","providers":["email"]}',
            '{}',
            NOW(),
            NOW(),
            '',
            '',
            NULL
        ) RETURNING id INTO admin_user_id;

        RAISE NOTICE 'Admin user created with email: %', admin_email;
    ELSE
        RAISE NOTICE 'Admin user with email % already exists.', admin_email;
    END IF;

    -- Now, handle the profile creation or update.
    -- The handle_new_user trigger will create a profile with the 'client' role.
    -- We need to update it to 'admin'.

    -- Upsert the profile for the admin user to ensure their role is 'admin'
    INSERT INTO public.profiles (id, username, email, full_name, role, company_name)
    VALUES (admin_user_id, 'admin', admin_email, 'Admin User', 'admin', 'Survey Corp')
    ON CONFLICT (id) DO UPDATE
    SET
        username = 'admin',
        full_name = 'Admin User',
        role = 'admin',
        company_name = 'Survey Corp',
        updated_at = NOW();

    RAISE NOTICE 'Admin profile created/updated for user ID: %', admin_user_id;

END $$;
