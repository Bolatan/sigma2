-- Drop the existing, restrictive policy if it exists.
-- The name is an assumption, but it's good practice to drop before creating.
DROP POLICY IF EXISTS "Allow user-specific file uploads" ON storage.objects;

-- Create a new, less restrictive policy for file uploads.
-- This policy allows any authenticated user to upload files to the 'file-uploads' bucket.
-- The application logic in `uploadFile` is responsible for ensuring that the file path
-- includes the user's ID, which prevents users from accessing each other's files.
CREATE POLICY "Allow authenticated uploads"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'file-uploads');

-- Allow service_role to upload files as well, which is needed for offline sync.
-- The `uploadFile` server action still ensures the path is namespaced by user_id.
CREATE POLICY "Allow service_role uploads"
    ON storage.objects FOR INSERT
    TO service_role
    WITH CHECK (bucket_id = 'file-uploads');