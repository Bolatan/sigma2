-- Create a function to securely get the email for a given username
-- This is needed for the login form, as RLS prevents unauthenticated users from reading the profiles table.
CREATE OR REPLACE FUNCTION public.get_email_for_username(p_username CITEXT)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_email TEXT;
BEGIN
  -- This function runs with the privileges of the owner, bypassing RLS
  -- to fetch the email for the login process.
  SELECT email INTO v_email
  FROM public.profiles
  WHERE TRIM(LOWER(username)) = TRIM(LOWER(p_username));

  RETURN v_email;
END;
$$;
