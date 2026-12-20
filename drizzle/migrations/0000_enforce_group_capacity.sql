ALTER TABLE public.group_sessions ADD CONSTRAINT group_sessions_five_places CHECK (capacity = 5);
CREATE OR REPLACE FUNCTION public.reserve_group_seats() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND OLD.group_session_id IS NOT NULL THEN
    UPDATE public.group_sessions SET seats_taken = GREATEST(0, seats_taken - OLD.participant_count)
    WHERE id = OLD.group_session_id;
  END IF;
  IF NEW.group_session_id IS NOT NULL THEN
    IF NEW.goal <> 'Записаться в группу' OR NEW.booking_date IS NOT NULL OR NEW.participant_count IS NULL OR NEW.participant_count NOT BETWEEN 1 AND 5 THEN
      RAISE EXCEPTION 'Invalid group booking';
    END IF;
    UPDATE public.group_sessions SET seats_taken = seats_taken + NEW.participant_count
      WHERE id = NEW.group_session_id AND is_published
        AND session_date >= (now() AT TIME ZONE 'Europe/Moscow')::date
        AND seats_taken + NEW.participant_count <= capacity;
    IF NOT FOUND THEN RAISE EXCEPTION 'Group session unavailable'; END IF;
  ELSIF NEW.goal = 'Записаться в группу' THEN
    RAISE EXCEPTION 'Group session required';
  END IF;
  RETURN NEW;
END; $$;
DROP TRIGGER reserve_group_seats ON public.workshop_requests;
CREATE TRIGGER reserve_group_seats BEFORE INSERT OR UPDATE OF group_session_id, participant_count, goal, booking_date ON public.workshop_requests
  FOR EACH ROW EXECUTE FUNCTION public.reserve_group_seats();
REVOKE EXECUTE ON FUNCTION public.reserve_group_seats() FROM public, anon, authenticated;