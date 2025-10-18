-- This migration addresses three issues related to the company_surveys table:
-- 1. Prevents assigning the same survey to the same company multiple times by adding a UNIQUE constraint.
-- 2. Grants 'admin' role full permissions to manage survey assignments (INSERT, UPDATE, DELETE).
-- 3. Fixes a bug where clients could not see their assigned surveys by updating the SELECT policy.

-- Step 1: Add a UNIQUE constraint to prevent duplicate survey assignments.
-- This ensures data integrity at the database level.
ALTER TABLE public.company_surveys
ADD CONSTRAINT company_surveys_company_id_survey_id_key UNIQUE (company_id, survey_id);

-- Step 2: Create a new policy to allow admins to manage company-survey assignments.
-- This is necessary for the survey assignment feature in the admin dashboard.
CREATE POLICY "Allow admins full access to company_surveys"
ON public.company_surveys
FOR ALL
TO authenticated
USING (get_my_role() = 'admin'::text)
WITH CHECK (get_my_role() = 'admin'::text);

-- Step 3: Update the existing SELECT policy to allow clients to see their own assignments.
-- The previous policy was too restrictive and only allowed admins to view assignments.
-- This combines admin and client access into a single, clear policy.
DROP POLICY IF EXISTS "Enable read access for admins" ON public.company_surveys;

CREATE POLICY "Allow role-based access to company_surveys"
ON public.company_surveys
FOR SELECT
TO authenticated
USING (
  (
    -- Admins can see all survey assignments
    get_my_role() = 'admin'::text
  )
  OR
  (
    -- Clients can only see assignments for their own company.
    get_my_role() = 'client'::text AND company_id = get_my_company_id()
  )
);