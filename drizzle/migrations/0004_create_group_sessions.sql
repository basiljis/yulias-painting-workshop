CREATE TABLE public.group_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  session_date date NOT NULL,
  theme text NOT NULL,
  description text NOT NULL DEFAULT '',
  image_url text,
  capacity integer NOT NULL DEFAULT 5 CHECK (capacity BETWEEN 1 AND 5),
  seats_taken integer NOT NULL DEFAULT 0,
  is_published boolean NOT NULL DEFAULT true,
  CONSTRAINT group_sessions_seats CHECK (seats_taken >= 0 AND seats_taken <= capacity)
);
CREATE INDEX group_sessions_date_idx ON public.group_sessions (session_date);

GRANT SELECT ON public.group_sessions TO anon, authenticated;
GRANT ALL ON public.group_sessions TO service_role;
ALTER TABLE public.group_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public published group sessions" ON public.group_sessions
  FOR SELECT TO anon, authenticated USING (is_published);

ALTER TABLE public.workshop_requests
  ADD COLUMN group_session_id uuid REFERENCES public.group_sessions(id) ON DELETE RESTRICT;
CREATE INDEX workshop_requests_group_session_id_idx ON public.workshop_requests (group_session_id);

CREATE FUNCTION public.reserve_group_seats() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.group_session_id IS NOT NULL THEN
    UPDATE public.group_sessions
      SET seats_taken = seats_taken + COALESCE(NEW.participant_count, 1)
      WHERE id = NEW.group_session_id
        AND is_published
        AND session_date >= (now() AT TIME ZONE 'Europe/Moscow')::date
        AND seats_taken + COALESCE(NEW.participant_count, 1) <= capacity;
    IF NOT FOUND THEN RAISE EXCEPTION 'Group session unavailable'; END IF;
  END IF;
  RETURN NEW;
END; $$;

CREATE FUNCTION public.release_group_seats() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF OLD.group_session_id IS NOT NULL THEN
    UPDATE public.group_sessions
      SET seats_taken = GREATEST(0, seats_taken - COALESCE(OLD.participant_count, 1))
      WHERE id = OLD.group_session_id;
  END IF;
  RETURN OLD;
END; $$;

REVOKE EXECUTE ON FUNCTION public.reserve_group_seats() FROM public, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.release_group_seats() FROM public, anon, authenticated;

CREATE TRIGGER reserve_group_seats BEFORE INSERT ON public.workshop_requests
  FOR EACH ROW EXECUTE FUNCTION public.reserve_group_seats();
CREATE TRIGGER release_group_seats AFTER DELETE ON public.workshop_requests
  FOR EACH ROW EXECUTE FUNCTION public.release_group_seats();

INSERT INTO public.group_sessions (session_date, theme, description, image_url) VALUES
  ('2027-01-23', 'Зимний пейзаж', 'Пишем маслом спокойный вечерний пейзаж: учимся передавать свет, воздух и глубину. Эскиз и холсты подготовлены заранее, каждый участник уносит свою картину.', 'https://zuqfvepicenvfbctrlot.supabase.co/storage/v1/object/public/workshop-themes/evening-calm.webp');