-- Create platform_settings table
CREATE TABLE IF NOT EXISTS public.platform_settings (
  id INT PRIMARY KEY DEFAULT 1,
  settings JSONB NOT NULL,
  CONSTRAINT single_row_check CHECK (id = 1)
);

-- Enable RLS
ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;

-- Insert default settings
INSERT INTO public.platform_settings (settings)
VALUES ('{
  "siteName": "Marketing Survey Platform",
  "siteDescription": "Professional survey and analytics platform",
  "allowRegistration": true,
  "requireEmailVerification": true,
  "maxSurveysPerUser": 50,
  "dataRetentionDays": 365,
  "enableAnalytics": true,
  "maintenanceMode": false
}');

-- RLS Policies for platform_settings
-- Admins can view and update settings
CREATE POLICY "Admins can manage platform settings" ON public.platform_settings
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- All authenticated users can view settings
CREATE POLICY "Authenticated users can view platform settings" ON public.platform_settings
  FOR SELECT USING (auth.role() = 'authenticated');
