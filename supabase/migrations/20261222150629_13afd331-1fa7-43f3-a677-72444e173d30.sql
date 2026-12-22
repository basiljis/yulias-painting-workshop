ALTER TABLE public.group_sessions
  ADD COLUMN second_session_date date;

ALTER TABLE public.group_sessions
  ADD CONSTRAINT group_sessions_second_date_after_first
  CHECK (second_session_date IS NULL OR second_session_date > session_date);

ALTER TABLE public.workshop_settings
  ADD COLUMN schedule_modal_enabled boolean NOT NULL DEFAULT true;