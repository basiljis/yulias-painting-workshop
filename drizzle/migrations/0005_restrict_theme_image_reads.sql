DROP POLICY IF EXISTS "Public read workshop theme images" ON storage.objects;
CREATE POLICY "Admins read theme images" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'workshop-themes' AND (SELECT public.has_role((SELECT auth.uid()), 'admin')));