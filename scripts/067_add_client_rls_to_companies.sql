-- RLS Policy for clients to view their own company
CREATE POLICY "Clients can view their own company" ON public.companies
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role = 'client' AND company_id = public.companies.id
    )
  );