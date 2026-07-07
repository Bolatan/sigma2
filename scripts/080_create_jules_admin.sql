-- Create a new admin user: jules_admin@marketingsurvey.com
-- Password: JulesAdmin2026!
-- This script is intended to be run manually in the Supabase SQL Editor.

DO $$
DECLARE
    admin_email TEXT := 'jules_admin@marketingsurvey.com';
    admin_pass TEXT := 'JulesAdmin2026!';
    admin_user_id UUID;
BEGIN
    -- Ensure the pgcrypto extension is enabled for password hashing
    CREATE EXTENSION IF NOT EXISTS pgcrypto;

    -- Check if the user already exists in auth.users
    SELECT id INTO admin_user_id FROM auth.users WHERE email = admin_email;

    -- If the user does not exist, create them
    IF admin_user_id IS NULL THEN
        -- Insert the new user into auth.users
        INSERT INTO auth.users (
            instance_id, id, aud, role, email, encrypted_password,
            email_confirmed_at, recovery_token, recovery_sent_at,
            last_sign_in_at, raw_app_meta_data, raw_user_meta_data,
            created_at, updated_at, confirmation_token, email_change,
            email_change_sent_at, confirmed_at
        )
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
            '{"full_name": "Jules Admin", "role": "admin"}',
            NOW(),
            NOW(),
            '',
            '',
            NULL,
            NOW()
        ) RETURNING id INTO admin_user_id;

        RAISE NOTICE 'Admin user created with email: %', admin_email;
    ELSE
        RAISE NOTICE 'Admin user with email % already exists.', admin_email;
    END IF;

    -- Upsert the profile for the admin user
    INSERT INTO public.profiles (id, username, email, full_name, role)
    VALUES (admin_user_id, 'jules_admin', admin_email, 'Jules Admin', 'admin')
    ON CONFLICT (id) DO UPDATE
    SET
        username = 'jules_admin',
        full_name = 'Jules Admin',
        role = 'admin',
        updated_at = NOW();

    RAISE NOTICE 'Admin profile created/updated for user ID: %', admin_user_id;

END $$;
