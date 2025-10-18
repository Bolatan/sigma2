-- This migration fixes a critical data leak where clients could see all surveys
-- instead of only those assigned to their company.
--
-- The issue was caused by two separate RLS policies on the `surveys` table for the
-- `authenticated` role, which were combined with OR, leading to overly permissive
-- access.
--
-- This fix consolidates the logic into a single, more explicit policy that correctly
-- handles permissions for different user roles.

-- 1. Drop the old, conflicting policies
DROP POLICY IF EXISTS "Allow client to view their own company's surveys" ON public.surveys;
DROP POLICY IF EXISTS "Admins can view all surveys" ON public.surveys;

-- 2. Create the new, consolidated policy for survey visibility
CREATE POLICY "Allow survey access based on role"
ON public.surveys
FOR SELECT
TO authenticated
USING (
  (
    -- Admins can see all surveys
    get_my_role() = 'admin'::text
  )
  OR
  (
    -- Clients can only see surveys assigned to their company.
    -- We explicitly check for the 'client' role for security.
    get_my_role() = 'client'::text AND EXISTS (
      SELECT 1
      FROM public.company_surveys cs
      WHERE cs.survey_id = surveys.id
      AND cs.company_id = get_my_company_id()
    )
  )
);