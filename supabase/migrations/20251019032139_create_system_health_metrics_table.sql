-- Create the table to store system health metrics
CREATE TABLE public.system_health_metrics (
  id bigint PRIMARY KEY DEFAULT 1,
  status text NOT NULL,
  uptime text NOT NULL,
  "responseTime" text NOT NULL,
  "activeUsers" integer NOT NULL,
  "totalRequests" integer NOT NULL,
  "errorRate" text NOT NULL,
  "cpuUsage" integer NOT NULL,
  "memoryUsage" integer NOT NULL,
  "diskUsage" integer NOT NULL,
  "dbConnections" integer NOT NULL,
  updated_at timestamptz DEFAULT now() NOT NULL,
  CONSTRAINT single_row_constraint CHECK (id = 1)
);

-- Enable Row Level Security
ALTER TABLE public.system_health_metrics ENABLE ROW LEVEL SECURITY;

-- Allow public read access
CREATE POLICY "Allow public read access" ON public.system_health_metrics
  FOR SELECT USING (true);

-- Insert initial data
INSERT INTO public.system_health_metrics (
  id,
  status,
  uptime,
  "responseTime",
  "activeUsers",
  "totalRequests",
  "errorRate",
  "cpuUsage",
  "memoryUsage",
  "diskUsage",
  "dbConnections"
) VALUES (
  1,
  'healthy',
  '99.9%',
  '145ms',
  1500,
  45000,
  '0.02%',
  50,
  60,
  70,
  25
);

-- Set up publication for realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.system_health_metrics;
