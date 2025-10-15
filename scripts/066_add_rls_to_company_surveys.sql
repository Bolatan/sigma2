-- This script enables RLS on the company_surveys table and adds policies
-- to allow clients to view surveys assigned to their company.

-- 1. Enable RLS on the table
ALTER TABLE public.company_surveys ENABLE ROW LEVEL SECURITY;

-- 2. Drop existing policies to ensure a clean slate (optional but good practice)
DROP POLICY IF EXISTS "Admins can view all company survey links" ON public.company_surveys;
DROP POLICY IF EXISTS "Clients can view their own company survey links" ON public.company_surveys;

-- 3. Create policy for Admins
-- Admins should be able to see all company-survey associations.
CREATE POLICY "Admins can view all company survey links"
    ON public.company_surveys FOR SELECT
    TO authenticated
    USING (
        (SELECT role FROM public.profiles WHERE id = auth.uid()) = 'admin'
    );

-- 4. Create policy for Clients
-- Users should be able to see the surveys linked to their own company.
CREATE POLICY "Clients can view their own company survey links"
    ON public.company_surveys FOR SELECT
    TO authenticated
    USING (
        company_id IN (
            SELECT p.company_id FROM public.profiles p
            WHERE p.id = auth.uid() AND p.company_id IS NOT NULL
        )
    );