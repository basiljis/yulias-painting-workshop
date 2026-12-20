ALTER TABLE public.workshop_requests DROP CONSTRAINT workshop_requests_status_check;
ALTER TABLE public.workshop_requests ADD CONSTRAINT workshop_requests_status_check
  CHECK (status IN ('new', 'confirmed', 'done', 'cancelled'));

DROP INDEX public.workshop_requests_booking_date_unique;
CREATE UNIQUE INDEX workshop_requests_booking_date_unique ON public.workshop_requests (booking_date)
  WHERE booking_date IS NOT NULL AND status <> 'cancelled';

CREATE OR REPLACE FUNCTION public.release_group_seats() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF OLD.group_session_id IS NOT NULL AND OLD.status <> 'cancelled' THEN
    UPDATE public.group_sessions
      SET seats_taken = GREATEST(0, seats_taken - COALESCE(OLD.participant_count, 1))
      WHERE id = OLD.group_session_id;
  END IF;
  RETURN OLD;
END; $$;

CREATE OR REPLACE FUNCTION public.release_workshop_date() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF OLD.booking_date IS NOT NULL AND OLD.status <> 'cancelled' THEN
    UPDATE public.workshop_dates SET is_available = true WHERE date = OLD.booking_date;
  END IF;
  RETURN OLD;
END; $$;

CREATE OR REPLACE FUNCTION public.cancel_workshop_request() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF OLD.status = 'cancelled' AND NEW.status <> 'cancelled' THEN
    RAISE EXCEPTION 'Cancelled request cannot be restored';
  END IF;
  IF NEW.status = 'cancelled' AND OLD.status <> 'cancelled' THEN
    IF OLD.group_session_id IS NOT NULL THEN
      UPDATE public.group_sessions
        SET seats_taken = GREATEST(0, seats_taken - COALESCE(OLD.participant_count, 1))
        WHERE id = OLD.group_session_id;
    END IF;
    IF OLD.booking_date IS NOT NULL THEN
      UPDATE public.workshop_dates SET is_available = true WHERE date = OLD.booking_date;
    END IF;
  END IF;
  RETURN NEW;
END; $$;
REVOKE EXECUTE ON FUNCTION public.cancel_workshop_request() FROM public, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.release_group_seats() FROM public, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.release_workshop_date() FROM public, anon, authenticated;
CREATE TRIGGER cancel_workshop_request BEFORE UPDATE OF status ON public.workshop_requests
  FOR EACH ROW EXECUTE FUNCTION public.cancel_workshop_request();

DROP POLICY "Admins update requests" ON public.workshop_requests;
CREATE POLICY "Admins update, owners cancel requests" ON public.workshop_requests FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()) OR (SELECT public.has_role((SELECT auth.uid()), 'admin')))
  WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin'))
    OR (user_id = (SELECT auth.uid()) AND status = 'cancelled'));