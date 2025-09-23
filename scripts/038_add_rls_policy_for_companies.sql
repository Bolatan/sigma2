CREATE POLICY "Allow authenticated users to view companies" ON public.companies
  FOR SELECT USING (auth.role() = 'authenticated');
