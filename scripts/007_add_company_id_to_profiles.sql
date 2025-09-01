-- Add company_id to profiles table
ALTER TABLE public.profiles
ADD COLUMN company_id UUID REFERENCES public.companies(id) ON DELETE SET NULL;

-- Create index for company_id
CREATE INDEX idx_profiles_company_id ON public.profiles(company_id);
