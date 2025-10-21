-- Create the table to store service health metrics
CREATE TABLE public.service_health_metrics (
  id bigserial PRIMARY KEY,
  name text NOT NULL,
  status text NOT NULL,
  uptime text NOT NULL,
  "responseTime" text NOT NULL,
  updated_at timestamptz DEFAULT now() NOT NULL
);

-- Enable Row Level Security
ALTER TABLE public.service_health_metrics ENABLE ROW LEVEL SECURITY;

-- Allow public read access
CREATE POLICY "Allow public read access" ON public.service_health_metrics
  FOR SELECT USING (true);

-- Insert initial data for services
INSERT INTO public.service_health_metrics (name, status, uptime, "responseTime") VALUES
('Web Server', 'healthy', '99.9%', '120ms'),
('Database', 'healthy', '99.8%', '45ms'),
('Email Service', 'warning', '98.5%', '230ms'),
('File Storage', 'healthy', '99.9%', '89ms');

-- Set up publication for realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.service_health_metrics;
