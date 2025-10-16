-- This script fixes the RLS policy for admins on the company_surveys table.
-- The previous policy used a subquery to check the user's role, which was
-- causing issues when called from within the get_companies_with_details function.
-- This updated policy uses the get_my_role() function for a more reliable check.

-- 1. Drop the old policy
DROP POLICY IF EXISTS "Admins can view all company survey links" ON public.company_surveys;

-- 2. Create the new, corrected policy for Admins
CREATE POLICY "Admins can view all company survey links"
    ON public.company_surveys FOR SELECT
    TO authenticated
    USING ( (get_my_role() = 'admin'::text) );