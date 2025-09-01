-- Add company_id to surveys table
ALTER TABLE public.surveys
ADD COLUMN company_id UUID REFERENCES public.companies(id) ON DELETE SET NULL;

-- Create index for company_id
CREATE INDEX idx_surveys_company_id ON public.surveys(company_id);

-- Update RLS policies to allow clients to view surveys assigned to their company
CREATE POLICY "Clients can view surveys assigned to their company" ON public.surveys
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND company_id = surveys.company_id
    )
  );
