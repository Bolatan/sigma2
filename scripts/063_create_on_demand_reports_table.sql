-- Create enum for report status
CREATE TYPE report_status AS ENUM ('completed', 'failed');

-- Create reports table for on-demand reports
CREATE TABLE IF NOT EXISTS public.reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  report_type TEXT NOT NULL,
  format TEXT NOT NULL,
  status report_status NOT NULL,
  survey_id UUID,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  created_by UUID REFERENCES public.profiles(id) ON DELETE CASCADE
);

-- Enable RLS on the table
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;

-- RLS Policies for reports
CREATE POLICY "Admins can manage all reports" ON public.reports
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

CREATE POLICY "Users can view their own reports" ON public.reports
  FOR SELECT USING (created_by = auth.uid());

-- Create indexes for better performance
CREATE INDEX idx_reports_created_by ON public.reports(created_by);
CREATE INDEX idx_reports_survey_id ON public.reports(survey_id);