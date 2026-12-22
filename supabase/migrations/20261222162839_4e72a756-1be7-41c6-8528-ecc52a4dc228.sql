ALTER TABLE public.workshop_types ADD COLUMN max_participants integer NOT NULL DEFAULT 5
  CONSTRAINT workshop_types_max_participants_check CHECK (max_participants BETWEEN 1 AND 20);
UPDATE public.workshop_types SET max_participants = 3 WHERE goal = 'Для выставки или проекта';

ALTER TABLE public.group_sessions DROP CONSTRAINT group_sessions_five_places;
ALTER TABLE public.group_sessions DROP CONSTRAINT group_sessions_capacity_check;
ALTER TABLE public.group_sessions ADD CONSTRAINT group_sessions_capacity_check CHECK (capacity BETWEEN 1 AND 20);

ALTER TABLE public.workshop_requests DROP CONSTRAINT workshop_max_five_participants;

CREATE OR REPLACE FUNCTION public.reserve_group_seats()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF TG_OP = 'UPDATE' AND OLD.group_session_id IS NOT NULL THEN
    UPDATE public.group_sessions SET seats_taken = GREATEST(0, seats_taken - OLD.participant_count)
    WHERE id = OLD.group_session_id;
  END IF;
  IF NEW.group_session_id IS NOT NULL THEN
    IF NEW.goal <> 'Записаться в группу' OR NEW.booking_date IS NOT NULL
       OR NEW.participant_count IS NULL OR NEW.participant_count NOT BETWEEN 1 AND 20 THEN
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
END; $function$;