-- Create settings table
CREATE TABLE IF NOT EXISTS public.settings (
  key TEXT PRIMARY KEY,
  value JSONB
);

-- Enable RLS
ALTER TABLE public.settings ENABLE ROW LEVEL SECURITY;

-- RLS Policies for settings
-- Admins can do anything
CREATE POLICY "Admins can manage settings" ON public.settings
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Authenticated users can read settings
CREATE POLICY "Authenticated users can read settings" ON public.settings
  FOR SELECT USING (auth.role() = 'authenticated');

-- Seed initial settings
INSERT INTO public.settings (key, value) VALUES
  ('site_title', '"Marketing Survey App"'),
  ('allow_registration', 'true')
ON CONFLICT (key) DO NOTHING;
