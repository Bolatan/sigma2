-- 046_create_report_configurations_table.sql

-- Create the table to store report configurations for each company
CREATE TABLE IF NOT EXISTS public.report_configurations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    company_id uuid NOT NULL,
    sections text[] NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT report_configurations_pkey PRIMARY KEY (id),
    CONSTRAINT report_configurations_company_id_key UNIQUE (company_id),
    CONSTRAINT report_configurations_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.companies(id) ON DELETE CASCADE
);

-- Add comments to the table and columns
COMMENT ON TABLE public.report_configurations IS 'Stores customizable report section configurations for each company.';
COMMENT ON COLUMN public.report_configurations.company_id IS 'The company this configuration applies to.';
COMMENT ON COLUMN public.report_configurations.sections IS 'An array of section keys to include in the report.';

-- Enable Row Level Security
ALTER TABLE public.report_configurations ENABLE ROW LEVEL SECURITY;

-- Create a trigger function to update the updated_at timestamp
CREATE OR REPLACE FUNCTION public.set_current_timestamp_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create a trigger that uses the function
CREATE TRIGGER handle_report_configurations_updated_at
BEFORE UPDATE ON public.report_configurations
FOR EACH ROW
EXECUTE FUNCTION public.set_current_timestamp_updated_at();


-- RLS Policies
-- Admins can manage all report configurations
CREATE POLICY "Allow admins full access to report_configurations"
ON public.report_configurations
FOR ALL
TO authenticated
USING (is_admin(auth.uid()))
WITH CHECK (is_admin(auth.uid()));

-- Users can view the configuration for their own company
CREATE POLICY "Allow users to view own company report_configuration"
ON public.report_configurations
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM profiles
    WHERE profiles.id = auth.uid() AND profiles.company_id = report_configurations.company_id
  )
);