DROP POLICY "Admins read email log" ON public.email_log;
CREATE POLICY "Admins read email log" ON public.email_log FOR SELECT TO authenticated USING (public.has_role((select auth.uid()), 'admin'));