-- Drop the existing function to avoid conflicts
DROP FUNCTION IF EXISTS public.get_companies_with_details();

-- Enable RLS on company_surveys if it's not already enabled
ALTER TABLE public.company_surveys ENABLE ROW LEVEL SECURITY;

-- Allow admin users to see all companies
CREATE POLICY "Enable read access for admins" ON "public"."companies"
AS PERMISSIVE FOR SELECT
TO "authenticated"
USING (get_my_claim('user_role'::text) = '"admin"'::jsonb);

-- Allow admin users to see all company_surveys
CREATE POLICY "Enable read access for admins" ON "public"."company_surveys"
AS PERMISSIVE FOR SELECT
TO "authenticated"
USING (get_my_claim('user_role'::text) = '"admin"'::jsonb);

-- Recreate the function to get company details
CREATE OR REPLACE FUNCTION public.get_companies_with_details()
 RETURNS TABLE(id uuid, name text, created_at timestamp with time zone, clients jsonb, surveys jsonb)
 LANGUAGE plpgsql
 SECURITY DEFINER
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
$function$
;