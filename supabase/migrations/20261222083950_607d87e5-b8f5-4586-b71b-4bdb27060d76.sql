CREATE TABLE public.telegram_accounts (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  telegram_id bigint NOT NULL UNIQUE,
  username text NOT NULL DEFAULT '',
  first_name text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.telegram_accounts TO authenticated;
GRANT ALL ON public.telegram_accounts TO service_role;
ALTER TABLE public.telegram_accounts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Telegram link readable by owner or admin" ON public.telegram_accounts
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) OR (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));

CREATE TABLE public.telegram_logins (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  start_token text NOT NULL UNIQUE,
  poll_hash text NOT NULL,
  purpose text NOT NULL CHECK (purpose IN ('login', 'link')),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  telegram_id bigint,
  telegram_username text NOT NULL DEFAULT '',
  telegram_name text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'opened', 'confirmed', 'used')),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT now() + interval '10 minutes'
);
CREATE INDEX telegram_logins_created_at_idx ON public.telegram_logins (created_at);
GRANT ALL ON public.telegram_logins TO service_role;
ALTER TABLE public.telegram_logins ENABLE ROW LEVEL SECURITY;