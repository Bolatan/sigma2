-- Create enum for report types
CREATE TYPE report_type AS ENUM ('summary', 'detailed', 'comparison', 'trend');

-- Create enum for report formats
CREATE TYPE report_format AS ENUM ('pdf', 'excel', 'csv');

-- Create enum for report schedules
CREATE TYPE report_schedule AS ENUM ('daily', 'weekly', 'monthly', 'quarterly');

-- Create scheduled_reports table
CREATE TABLE IF NOT EXISTS public.scheduled_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT,
  report_type report_type NOT NULL,
  format report_format NOT NULL,
  schedule report_schedule NOT NULL,
  recipients TEXT[] NOT NULL,
  is_active BOOLEAN DEFAULT true,
  last_sent TIMESTAMP WITH TIME ZONE,
  next_send TIMESTAMP WITH TIME ZONE,
  survey_ids UUID[],
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  created_by UUID REFERENCES public.profiles(id) ON DELETE CASCADE
);

-- Enable RLS on the table
ALTER TABLE public.scheduled_reports ENABLE ROW LEVEL SECURITY;

-- RLS Policies for scheduled_reports
CREATE POLICY "Admins can manage all scheduled reports" ON public.scheduled_reports
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

CREATE POLICY "Users can view their own scheduled reports" ON public.scheduled_reports
  FOR SELECT USING (created_by = auth.uid());

-- Create indexes for better performance
CREATE INDEX idx_scheduled_reports_created_by ON public.scheduled_reports(created_by);
CREATE INDEX idx_scheduled_reports_next_send ON public.scheduled_reports(next_send);