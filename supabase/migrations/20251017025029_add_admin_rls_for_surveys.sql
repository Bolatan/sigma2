-- This script adds a new RLS policy to allow admins to view all surveys.
-- This is necessary because the existing policy only allows clients to
-- view surveys associated with their company, which excludes admins.

-- 1. Drop the old policy if it exists, to ensure a clean slate.
DROP POLICY IF EXISTS "Admins can view all surveys" ON public.surveys;

-- 2. Create the new policy for Admins
CREATE POLICY "Admins can view all surveys"
    ON public.surveys FOR SELECT
    TO authenticated
    USING ( (get_my_role() = 'admin'::text) );