-- Creates a security definer function to get the current user's company_id
-- without invoking the RLS policy on the profiles table, avoiding recursion.
CREATE OR REPLACE FUNCTION get_my_company_id()
RETURNS uuid
SECURITY DEFINER
-- IMPORTANT: This function is defined with the security definer option
-- so that it can bypass the RLS policy on the public.profiles table.
-- It is owned by the postgres user, which is not subject to RLS.
SET search_path = public
AS $$
DECLARE
    company_id_val uuid;
BEGIN
    SELECT company_id INTO company_id_val FROM public.profiles WHERE id = auth.uid();
    RETURN company_id_val;
END;
$$ LANGUAGE plpgsql;