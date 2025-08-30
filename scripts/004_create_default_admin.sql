-- Create a default admin user.
-- IMPORTANT: This script only creates the user and their profile. The password must be set through the Supabase dashboard or API.
-- The provided password is "Ogbogbo123$".

-- 1. Create the user in auth.users
-- This step requires manual intervention through the Supabase dashboard or a server-side script with admin privileges.
-- Go to Authentication -> Users -> Add user in your Supabase dashboard.
-- Use the following details:
-- Email: admin@marketingsurvey.com
-- Password: Ogbogbo123$

-- 2. After creating the user in Supabase Auth, get the user's ID (UUID).
-- Then, run the following SQL to create the user's profile and set their role to 'admin'.
-- Replace 'the-admin-uuid-from-supabase' with the actual UUID.

DO $$
DECLARE
    admin_uuid uuid;
BEGIN
    -- This is a placeholder for the actual UUID you get from Supabase Auth
    -- For a real-world scenario, you would fetch this dynamically or replace it manually.
    -- For this script, we'll assume a user has been created and we're linking the profile.
    -- In a seeded environment, you might have a known UUID.

    -- As an example, we'll try to find the user by email. If they exist, we update their profile.
    -- This part of the script assumes you've already created the user via Supabase UI or API.

    SELECT id INTO admin_uuid FROM auth.users WHERE email = 'admin@marketingsurvey.com';

    IF admin_uuid IS NOT NULL THEN
        -- Insert the profile for the admin user
        INSERT INTO public.profiles (id, username, email, full_name, role, company_name)
        VALUES (admin_uuid, 'admin', 'admin@marketingsurvey.com', 'Admin User', 'admin', 'Survey Corp')
        ON CONFLICT (id) DO UPDATE
        SET
            username = 'admin',
            full_name = 'Admin User',
            role = 'admin',
            company_name = 'Survey Corp';
    ELSE
        -- If the user doesn't exist, this script won't create the auth.users entry due to security restrictions.
        -- The user must be created via Supabase authentication features first.
        RAISE NOTICE 'Admin user with email admin@marketingsurvey.com not found in auth.users. Please create it first.';
    END IF;
END $$;
