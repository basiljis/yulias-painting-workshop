ALTER TABLE public.group_sessions ADD COLUMN image_path text;
COMMENT ON COLUMN public.group_sessions.image_url IS 'Optional external https image; image_path (workshop-themes bucket) is preferred';
CREATE POLICY "Public read workshop theme images" ON storage.objects
  FOR SELECT TO anon, authenticated USING (bucket_id = 'workshop-themes');
UPDATE public.group_sessions SET image_path = 'evening-calm.webp', image_url = NULL WHERE theme = 'Зимний пейзаж' AND session_date = '2027-01-23';