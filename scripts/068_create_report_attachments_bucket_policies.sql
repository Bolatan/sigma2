-- Create policies for the 'report-attachments' bucket.
-- This bucket is used to temporarily store generated reports before they are emailed.

-- Allow service_role to perform all actions, as it handles the report generation and cleanup process.
CREATE POLICY "Allow service_role full access to report attachments"
  ON storage.objects FOR ALL
  TO service_role
  WITH CHECK (bucket_id = 'report-attachments');

-- Allow authenticated users to read from the bucket.
-- This is necessary so they can download the reports via the signed URLs.
CREATE POLICY "Allow authenticated users to read report attachments"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (bucket_id = 'report-attachments');