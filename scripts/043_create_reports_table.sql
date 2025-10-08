-- Create the report_status enum type
CREATE TYPE report_status AS ENUM ('pending', 'processing', 'completed', 'failed');

-- Create the reports table
CREATE TABLE reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  report_type TEXT NOT NULL,
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
  survey_id UUID REFERENCES surveys(id) ON DELETE CASCADE,
  generated_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  status report_status NOT NULL DEFAULT 'pending',
  file_url TEXT,
  editable_sections JSONB
);

-- Add indexes for performance
CREATE INDEX ON reports (company_id);
CREATE INDEX ON reports (survey_id);
CREATE INDEX ON reports (generated_by);
CREATE INDEX ON reports (status);

-- Add RLS policy for reports
ALTER TABLE reports ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow admins to manage all reports"
ON reports
FOR ALL
TO authenticated
USING (
  (get_my_claim('user_role'::text)) = '"admin"'::jsonb
)
WITH CHECK (
  (get_my_claim('user_role'::text)) = '"admin"'::jsonb
);

CREATE POLICY "Allow company owners to view their reports"
ON reports
FOR SELECT
TO authenticated
USING (
  company_id = (get_my_claim('company_id'::text))::uuid
);

-- Function to update the updated_at timestamp
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to automatically update the updated_at timestamp
CREATE TRIGGER handle_report_update
BEFORE UPDATE ON reports
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();