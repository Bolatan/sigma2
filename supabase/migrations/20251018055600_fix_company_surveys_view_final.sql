-- Drop the existing function to avoid conflicts
DROP FUNCTION IF EXISTS public.get_companies_with_details();

-- Enable RLS for the tables if not already enabled
ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.surveys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.survey_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.company_surveys ENABLE ROW LEVEL SECURITY;

-- Helper function to get a claim from the JWT
CREATE OR REPLACE FUNCTION get_my_claim(claim TEXT) RETURNS JSONB
    LANGUAGE sql STABLE
    AS $$
  select nullif(current_setting('request.jwt.claims', true), '')::jsonb->claim;
$$;

-- Policy for companies table
DROP POLICY IF EXISTS "Allow client to view their own company" ON public.companies;
CREATE POLICY "Allow client to view their own company"
ON public.companies
FOR SELECT
TO authenticated
USING (get_my_claim('user_role')::text = '"admin"' or id = get_my_company_id());

-- Policy for company_surveys table
DROP POLICY IF EXISTS "Admins can view all company-survey links" ON public.company_surveys;
CREATE POLICY "Admins can view all company-survey links"
    ON public.company_surveys FOR SELECT
    TO authenticated
    USING ( (get_my_role() = 'admin'::text) );

-- Recreate the function to get company details
CREATE OR REPLACE FUNCTION public.get_companies_with_details()
 RETURNS TABLE(id uuid, name text, created_at timestamp with time zone, clients jsonb, surveys jsonb)
 LANGUAGE plpgsql
 SECURITY DEFINER
SET search_path = public
AS $function$
BEGIN
    RETURN QUERY
    SELECT
        c.id,
        c.name,
        c.created_at,
        (
            SELECT jsonb_agg(jsonb_build_object('id', u.id, 'full_name', p.full_name, 'email', u.email))
            FROM auth.users u
            JOIN public.profiles p ON u.id = p.id
            WHERE p.company_id = c.id
        ) AS clients,
        (
            SELECT jsonb_agg(jsonb_build_object('id', s.id, 'title', s.title))
            FROM surveys s
            JOIN company_surveys cs ON cs.survey_id = s.id
            WHERE cs.company_id = c.id
        ) AS surveys
    FROM
        companies c
    ORDER BY
        c.name;
END;
$function$;

-- Grant execute permission to the authenticated role
GRANT EXECUTE ON FUNCTION public.get_companies_with_details() TO authenticated;