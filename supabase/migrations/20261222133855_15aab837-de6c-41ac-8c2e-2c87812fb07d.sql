ALTER TABLE public.telegram_accounts DROP CONSTRAINT telegram_accounts_user_id_fkey;
ALTER TABLE public.telegram_accounts ADD CONSTRAINT telegram_accounts_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE;
ALTER TABLE public.telegram_logins DROP CONSTRAINT telegram_logins_user_id_fkey;
ALTER TABLE public.telegram_logins ADD CONSTRAINT telegram_logins_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE;
ALTER TABLE public.telegram_accounts ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE public.telegram_logins ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now();
CREATE FUNCTION public.set_telegram_updated_at() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$ BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;
CREATE TRIGGER telegram_accounts_updated BEFORE UPDATE ON public.telegram_accounts FOR EACH ROW EXECUTE FUNCTION public.set_telegram_updated_at();
CREATE TRIGGER telegram_logins_updated BEFORE UPDATE ON public.telegram_logins FOR EACH ROW EXECUTE FUNCTION public.set_telegram_updated_at();