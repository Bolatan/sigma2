-- Function to get the role of the currently authenticated user
CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS user_role
LANGUAGE plpgsql
SECURITY DEFINER
-- SET search_path = public, extensions
SET search_path = public
AS $$
DECLARE
  v_role user_role;
BEGIN
  -- Bypasses RLS because of SECURITY DEFINER
  SELECT role INTO v_role
  FROM public.profiles
  WHERE id = auth.uid();

  RETURN v_role;
END;
$$;

-- Drop the old, recursive RLS policies on the profiles table
DROP POLICY IF EXISTS "Admins can view all profiles" ON public.profiles;
DROP POLICY IF EXISTS "Agents can view client profiles" ON public.profiles;

-- Recreate the policies using the get_my_role() helper function to avoid recursion

-- Users can view their own profile
CREATE POLICY "Users can view their own profile" ON public.profiles
  FOR SELECT USING (id = auth.uid());

-- Admins can view all profiles
CREATE POLICY "Admins can view all profiles" ON public.profiles
  FOR SELECT USING (public.get_my_role() = 'admin');

-- Agents can view client profiles
CREATE POLICY "Agents can view client profiles" ON public.profiles
  FOR SELECT USING (
    (public.get_my_role() = 'agent' AND role = 'client')
  );
