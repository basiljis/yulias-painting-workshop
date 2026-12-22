DROP POLICY "Own notifications are readable" ON public.notifications;
DROP POLICY "Own notifications can be marked read" ON public.notifications;
CREATE POLICY "Own notifications are readable" ON public.notifications FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()) AND (area <> 'admin' OR public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Own notifications can be marked read" ON public.notifications FOR UPDATE TO authenticated
  USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));