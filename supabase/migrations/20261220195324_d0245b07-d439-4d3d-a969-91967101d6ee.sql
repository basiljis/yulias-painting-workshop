GRANT SELECT ON public.email_log TO authenticated;
CREATE POLICY "Admins read email log" ON public.email_log FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));