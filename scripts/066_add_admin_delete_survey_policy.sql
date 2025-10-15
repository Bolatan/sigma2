-- This policy allows users with the 'admin' role to delete surveys.
CREATE POLICY "Admins can delete surveys"
    ON public.surveys FOR DELETE
    TO authenticated
    USING (
        (SELECT role FROM public.profiles WHERE id = auth.uid()) = 'admin'
    );