-- Create a default admin user for testing
-- Note: This user will need to be created through Supabase Auth first
-- Then this script will update their role to admin

-- Insert default admin profile (assuming the user has already registered through Supabase Auth)
-- You'll need to replace 'your-admin-uuid' with the actual UUID from Supabase Auth after registration

-- For testing purposes, here's the default admin credentials:
-- Email: admin@marketingsurvey.com  
-- Password: Admin123!
-- Role: admin

-- After the user registers with the above credentials, run this to make them an admin:
-- UPDATE public.profiles 
-- SET role = 'admin', full_name = 'System Administrator', company_name = 'Marketing Survey Platform'
-- WHERE email = 'admin@marketingsurvey.com';

-- Or you can create additional test users:
-- Agent: agent@test.com / Agent123!
-- Client: client@test.com / Client123!

-- Note: Users must first register through the /auth/register page, then their roles can be updated here
