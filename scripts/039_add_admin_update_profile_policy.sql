-- This script adds a new RLS policy to allow users with the 'admin' role
-- to update any user profile in the public.profiles table. This is necessary
-- for the client management functionality where admins can assign companies
-- to client users.

CREATE POLICY "Admins can update all profiles"
  ON public.profiles
  FOR UPDATE
  USING (public.get_my_role() = 'admin')
  WITH CHECK (public.get_my_role() = 'admin');
