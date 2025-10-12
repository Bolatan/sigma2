-- Drop the existing policy first to avoid conflicts
DROP POLICY IF EXISTS "Allow public access to all surveys" ON public.surveys;

-- Create a new policy to allow public read-only access to all surveys
CREATE POLICY "Allow public access to all surveys"
    ON public.surveys FOR SELECT
    USING (true);