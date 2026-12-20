CREATE TYPE public.app_role AS ENUM ('admin', 'user');

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE roles && array['public', 'anon']::name[] AND concat(qual, ' ', with_check) ~ '(^|[^A-Za-z0-9_.]|public\.)has_role\(') THEN
    RAISE EXCEPTION 'a policy that calls has_role still applies to anon';
  END IF;
END $$;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;

CREATE POLICY "Users read own roles" ON public.user_roles FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE TABLE public.admin_emails (email text PRIMARY KEY CHECK (email = lower(email)));
GRANT ALL ON public.admin_emails TO service_role;
ALTER TABLE public.admin_emails ENABLE ROW LEVEL SECURITY;
INSERT INTO public.admin_emails (email) VALUES ('info@prosetskaya.ru');

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL DEFAULT '',
  contact text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.profiles TO authenticated;
GRANT INSERT (id, full_name, contact), UPDATE (full_name, contact, updated_at) ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Profiles readable by owner or admin" ON public.profiles FOR SELECT TO authenticated
  USING (id = (SELECT auth.uid()) OR (SELECT public.has_role((SELECT auth.uid()), 'admin')));
CREATE POLICY "Users create own profile" ON public.profiles FOR INSERT TO authenticated
  WITH CHECK (id = (SELECT auth.uid()));
CREATE POLICY "Users update own profile" ON public.profiles FOR UPDATE TO authenticated
  USING (id = (SELECT auth.uid())) WITH CHECK (id = (SELECT auth.uid()));

CREATE OR REPLACE FUNCTION public.handle_auth_user() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, contact)
  VALUES (NEW.id,
    left(COALESCE(NEW.raw_user_meta_data ->> 'full_name', NEW.raw_user_meta_data ->> 'name', ''), 120),
    COALESCE(NEW.email, ''))
  ON CONFLICT (id) DO NOTHING;
  IF NEW.email_confirmed_at IS NOT NULL AND NEW.email IS NOT NULL
     AND EXISTS (SELECT 1 FROM public.admin_emails WHERE email = lower(NEW.email)) THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'admin')
    ON CONFLICT (user_id, role) DO NOTHING;
  END IF;
  RETURN NEW;
END; $$;
REVOKE EXECUTE ON FUNCTION public.handle_auth_user() FROM public, anon, authenticated;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_auth_user();
CREATE TRIGGER on_auth_user_confirmed AFTER UPDATE OF email_confirmed_at ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_auth_user();

ALTER TABLE public.workshop_requests ADD COLUMN user_id uuid;
ALTER TABLE public.workshop_requests ADD COLUMN status text NOT NULL DEFAULT 'new'
  CHECK (status IN ('new', 'confirmed', 'done'));
CREATE INDEX workshop_requests_user_idx ON public.workshop_requests (user_id, created_at DESC);
ALTER TABLE public.workshop_requests DROP CONSTRAINT workshop_requests_estimated_price_rub_check;
ALTER TABLE public.workshop_requests ADD CONSTRAINT workshop_requests_estimated_price_positive CHECK (estimated_price_rub > 0);
GRANT SELECT, DELETE ON public.workshop_requests TO authenticated;
GRANT UPDATE (status) ON public.workshop_requests TO authenticated;
GRANT ALL ON public.workshop_requests TO service_role;
CREATE POLICY "Requests readable by owner or admin" ON public.workshop_requests FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) OR (SELECT public.has_role((SELECT auth.uid()), 'admin')));
CREATE POLICY "Admins update requests" ON public.workshop_requests FOR UPDATE TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin')))
  WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin')));
CREATE POLICY "Admins delete requests" ON public.workshop_requests FOR DELETE TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin')));

ALTER TABLE public.group_sessions ADD COLUMN price_rub integer NOT NULL DEFAULT 35000 CHECK (price_rub > 0);
DROP POLICY "Public published group sessions" ON public.group_sessions;
GRANT SELECT ON public.group_sessions TO anon, authenticated;
GRANT INSERT (session_date, theme, description, image_path, is_published, price_rub),
      UPDATE (session_date, theme, description, image_path, is_published, price_rub),
      DELETE ON public.group_sessions TO authenticated;
GRANT ALL ON public.group_sessions TO service_role;
CREATE POLICY "Public published group sessions" ON public.group_sessions FOR SELECT TO anon USING (is_published);
CREATE POLICY "Published or admin group sessions" ON public.group_sessions FOR SELECT TO authenticated
  USING (is_published OR (SELECT public.has_role((SELECT auth.uid()), 'admin')));
CREATE POLICY "Admins create group sessions" ON public.group_sessions FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin')));
CREATE POLICY "Admins update group sessions" ON public.group_sessions FOR UPDATE TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin')))
  WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin')));
CREATE POLICY "Admins delete group sessions" ON public.group_sessions FOR DELETE TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin')));

GRANT SELECT ON public.workshop_dates TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.workshop_dates TO authenticated;
GRANT ALL ON public.workshop_dates TO service_role;
CREATE POLICY "Admins create workshop dates" ON public.workshop_dates FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin')));
CREATE POLICY "Admins update workshop dates" ON public.workshop_dates FOR UPDATE TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin')))
  WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin')));
CREATE POLICY "Admins delete workshop dates" ON public.workshop_dates FOR DELETE TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin')));

CREATE TABLE public.workshop_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  price_per_person_rub integer NOT NULL DEFAULT 35000 CHECK (price_per_person_rub > 0)
);
GRANT SELECT ON public.workshop_settings TO anon, authenticated;
GRANT UPDATE (price_per_person_rub) ON public.workshop_settings TO authenticated;
GRANT ALL ON public.workshop_settings TO service_role;
ALTER TABLE public.workshop_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone reads workshop settings" ON public.workshop_settings FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Admins update workshop settings" ON public.workshop_settings FOR UPDATE TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin')))
  WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin')));
INSERT INTO public.workshop_settings (id) VALUES (true);

CREATE POLICY "Admins upload theme images" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'workshop-themes' AND (SELECT public.has_role((SELECT auth.uid()), 'admin')));
CREATE POLICY "Admins update theme images" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'workshop-themes' AND (SELECT public.has_role((SELECT auth.uid()), 'admin')))
  WITH CHECK (bucket_id = 'workshop-themes' AND (SELECT public.has_role((SELECT auth.uid()), 'admin')));
CREATE POLICY "Admins delete theme images" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'workshop-themes' AND (SELECT public.has_role((SELECT auth.uid()), 'admin')));
CREATE POLICY "Admins read request references" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'workshop-references' AND (SELECT public.has_role((SELECT auth.uid()), 'admin')));