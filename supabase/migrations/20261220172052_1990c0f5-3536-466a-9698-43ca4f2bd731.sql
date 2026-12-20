CREATE TABLE public.contact_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  name text NOT NULL,
  contact text NOT NULL,
  message text NOT NULL,
  consent boolean NOT NULL DEFAULT false,
  CONSTRAINT contact_messages_name_length CHECK (char_length(name) BETWEEN 1 AND 100),
  CONSTRAINT contact_messages_contact_length CHECK (char_length(contact) BETWEEN 1 AND 160),
  CONSTRAINT contact_messages_message_length CHECK (char_length(message) BETWEEN 1 AND 5000),
  CONSTRAINT contact_messages_consent_required CHECK (consent = true)
);

CREATE INDEX contact_messages_created_at_idx ON public.contact_messages (created_at DESC);

GRANT SELECT ON public.contact_messages TO authenticated;
GRANT ALL ON public.contact_messages TO service_role;

ALTER TABLE public.contact_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins read contact messages"
ON public.contact_messages
FOR SELECT
TO authenticated
USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));