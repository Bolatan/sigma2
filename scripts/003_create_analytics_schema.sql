-- Create analytics tables for advanced reporting
CREATE TABLE IF NOT EXISTS public.analytics_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT,
  report_type TEXT NOT NULL, -- 'summary', 'detailed', 'comparison', 'trend'
  format TEXT NOT NULL, -- 'pdf', 'excel', 'csv', 'json'
  survey_ids UUID[] NOT NULL,
  created_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  client_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  parameters JSONB DEFAULT '{}',
  data JSONB DEFAULT '{}',
  file_url TEXT,
  status TEXT DEFAULT 'pending', -- 'pending', 'processing', 'completed', 'failed'
  scheduled_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create analytics metrics table
CREATE TABLE IF NOT EXISTS public.analytics_metrics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  survey_id UUID NOT NULL REFERENCES public.surveys(id) ON DELETE CASCADE,
  metric_type TEXT NOT NULL, -- 'response_rate', 'completion_time', 'drop_off_rate', 'satisfaction_score'
  metric_value DECIMAL NOT NULL,
  metric_data JSONB DEFAULT '{}',
  calculated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  date_range_start TIMESTAMP WITH TIME ZONE,
  date_range_end TIMESTAMP WITH TIME ZONE
);

-- Create scheduled reports table
CREATE TABLE IF NOT EXISTS public.scheduled_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT,
  report_type TEXT NOT NULL,
  format TEXT NOT NULL,
  survey_ids UUID[] NOT NULL,
  created_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  client_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  recipients TEXT[] NOT NULL,
  schedule_pattern TEXT NOT NULL, -- 'daily', 'weekly', 'monthly', 'quarterly'
  schedule_config JSONB DEFAULT '{}',
  parameters JSONB DEFAULT '{}',
  is_active BOOLEAN DEFAULT true,
  last_sent_at TIMESTAMP WITH TIME ZONE,
  next_send_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create analytics insights table
CREATE TABLE IF NOT EXISTS public.analytics_insights (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  survey_id UUID NOT NULL REFERENCES public.surveys(id) ON DELETE CASCADE,
  insight_type TEXT NOT NULL, -- 'trend', 'anomaly', 'recommendation', 'benchmark'
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  confidence_score DECIMAL DEFAULT 0.0,
  insight_data JSONB DEFAULT '{}',
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  expires_at TIMESTAMP WITH TIME ZONE
);

-- Enable RLS
ALTER TABLE public.analytics_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.analytics_metrics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scheduled_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.analytics_insights ENABLE ROW LEVEL SECURITY;

-- RLS Policies for analytics_reports
CREATE POLICY "Users can view their own reports" ON public.analytics_reports
  FOR SELECT USING (created_by = auth.uid() OR client_id = auth.uid());

CREATE POLICY "Users can create reports" ON public.analytics_reports
  FOR INSERT WITH CHECK (created_by = auth.uid());

CREATE POLICY "Users can update their own reports" ON public.analytics_reports
  FOR UPDATE USING (created_by = auth.uid());

-- RLS Policies for analytics_metrics
CREATE POLICY "Users can view metrics for their surveys" ON public.analytics_metrics
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.surveys 
      WHERE id = analytics_metrics.survey_id 
      AND (created_by = auth.uid() OR client_id = auth.uid())
    )
  );

-- RLS Policies for scheduled_reports
CREATE POLICY "Users can manage their scheduled reports" ON public.scheduled_reports
  FOR ALL USING (created_by = auth.uid() OR client_id = auth.uid());

-- RLS Policies for analytics_insights
CREATE POLICY "Users can view insights for their surveys" ON public.analytics_insights
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.surveys 
      WHERE id = analytics_insights.survey_id 
      AND (created_by = auth.uid() OR client_id = auth.uid())
    )
  );

-- Create indexes for performance
CREATE INDEX idx_analytics_reports_created_by ON public.analytics_reports(created_by);
CREATE INDEX idx_analytics_reports_client_id ON public.analytics_reports(client_id);
CREATE INDEX idx_analytics_reports_status ON public.analytics_reports(status);
CREATE INDEX idx_analytics_metrics_survey_id ON public.analytics_metrics(survey_id);
CREATE INDEX idx_analytics_metrics_type ON public.analytics_metrics(metric_type);
CREATE INDEX idx_scheduled_reports_next_send ON public.scheduled_reports(next_send_at);
CREATE INDEX idx_analytics_insights_survey_id ON public.analytics_insights(survey_id);
CREATE INDEX idx_analytics_insights_type ON public.analytics_insights(insight_type);

-- Create function to calculate survey metrics
CREATE OR REPLACE FUNCTION calculate_survey_metrics(survey_uuid UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  total_responses INTEGER;
  completed_responses INTEGER;
  avg_completion_time DECIMAL;
  response_rate DECIMAL;
BEGIN
  -- Get response counts
  SELECT COUNT(*) INTO total_responses
  FROM public.survey_responses
  WHERE survey_id = survey_uuid;

  SELECT COUNT(*) INTO completed_responses
  FROM public.survey_responses
  WHERE survey_id = survey_uuid AND completed_at IS NOT NULL;

  -- Calculate response rate
  response_rate := CASE 
    WHEN total_responses > 0 THEN (completed_responses::DECIMAL / total_responses::DECIMAL) * 100
    ELSE 0
  END;

  -- Calculate average completion time (mock calculation)
  avg_completion_time := 180.0; -- 3 minutes average

  -- Insert or update metrics
  INSERT INTO public.analytics_metrics (survey_id, metric_type, metric_value, calculated_at)
  VALUES 
    (survey_uuid, 'response_rate', response_rate, NOW()),
    (survey_uuid, 'completion_time', avg_completion_time, NOW())
  ON CONFLICT (survey_id, metric_type, calculated_at::date) 
  DO UPDATE SET 
    metric_value = EXCLUDED.metric_value,
    calculated_at = EXCLUDED.calculated_at;
END;
$$;
