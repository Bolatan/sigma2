-- This migration fixes the issue where admins could not see surveys assigned to companies.
-- The problem was caused by a combination of restrictive RLS policies and the
-- `get_companies_with_details` function running with the invoker's permissions.

-- 1. Add a policy to allow admins to view all companies.
-- The existing policy only allowed clients to see their own company.
DROP POLICY IF EXISTS "Admins can view all companies" ON public.companies;
CREATE POLICY "Admins can view all companies"
    ON public.companies FOR SELECT
    TO authenticated
    USING ( (get_my_role() = 'admin'::text) );

-- 2. Enable RLS on company_surveys and allow admins to see all links.
-- This table was missing an RLS policy for admins.
ALTER TABLE public.company_surveys ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Admins can view all company-survey links" ON public.company_surveys;
CREATE POLICY "Admins can view all company-survey links"
    ON public.company_surveys FOR SELECT
    TO authenticated
    USING ( (get_my_role() = 'admin'::text) );

-- 3. Recreate the get_companies_with_details function with SECURITY DEFINER
-- This allows the function to bypass the user-level RLS and fetch all necessary data for the admin view.
DROP FUNCTION IF EXISTS public.get_companies_with_details();
CREATE OR REPLACE FUNCTION public.get_companies_with_details()
RETURNS TABLE(id uuid, name text, created_at timestamptz, clients jsonb, surveys jsonb)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
BEGIN
    RETURN QUERY
    WITH company_clients AS (
        SELECT
            p.company_id,
            jsonb_agg(jsonb_build_object('id', p.id, 'full_name', p.full_name, 'email', p.email)) AS clients
        FROM
            profiles p
        WHERE p.role = 'client'
        GROUP BY
            p.company_id
    ),
    company_surveys_agg AS (
      SELECT
          cs.company_id,
          jsonb_agg(jsonb_build_object('id', s.id, 'title', s.title)) AS surveys
      FROM
          company_surveys cs
      JOIN
          surveys s ON cs.survey_id = s.id
      GROUP BY
          cs.company_id
    )
    SELECT
        c.id,
        c.name,
        c.created_at,
        COALESCE(cc.clients, '[]'::jsonb) AS clients,
        COALESCE(csa.surveys, '[]'::jsonb) AS surveys
    FROM
        companies c
    LEFT JOIN
        company_clients cc ON c.id = cc.company_id
    LEFT JOIN
        company_surveys_agg csa ON c.id = csa.company_id
    ORDER BY
        c.name;
END;
$function$;

-- Grant execute permission to the authenticated role
GRANT EXECUTE ON FUNCTION public.get_companies_with_details() TO authenticated;