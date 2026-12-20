CREATE TABLE public.email_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL CHECK (char_length(kind) BETWEEN 1 AND 60),
  dedupe_key text UNIQUE CHECK (dedupe_key IS NULL OR char_length(dedupe_key) BETWEEN 1 AND 200),
  recipient_hash text NOT NULL CHECK (char_length(recipient_hash) = 64),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX email_log_recipient_idx ON public.email_log (recipient_hash, created_at DESC);
GRANT ALL ON public.email_log TO service_role;
ALTER TABLE public.email_log ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE public.email_log IS 'Журнал отправленных писем: защита от повторов и слишком частых писем. Адрес хранится только в виде хеша; читает и пишет только сервер.';