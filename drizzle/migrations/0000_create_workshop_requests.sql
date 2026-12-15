CREATE TABLE public.workshop_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  name TEXT NOT NULL,
  contact TEXT NOT NULL,
  goal TEXT NOT NULL,
  direction TEXT NOT NULL,
  genre TEXT NOT NULL,
  participants TEXT NOT NULL,
  reference_type TEXT NOT NULL,
  artwork_title TEXT,
  comment TEXT NOT NULL DEFAULT '',
  reference_paths TEXT[] NOT NULL DEFAULT '{}',
  consent BOOLEAN NOT NULL DEFAULT false,
  CONSTRAINT workshop_requests_consent CHECK (consent = true),
  CONSTRAINT workshop_requests_reference_type CHECK (reference_type IN ('existing', 'custom'))
);
REVOKE ALL ON public.workshop_requests FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.workshop_requests TO service_role;
ALTER TABLE public.workshop_requests ENABLE ROW LEVEL SECURITY;