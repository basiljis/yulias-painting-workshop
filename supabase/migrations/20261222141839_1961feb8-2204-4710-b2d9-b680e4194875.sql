CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  kind text NOT NULL,
  title text NOT NULL,
  body text NOT NULL DEFAULT '',
  area text NOT NULL DEFAULT 'account' CHECK (area IN ('account','admin')),
  section text NOT NULL DEFAULT 'requests',
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX notifications_user_created_idx ON public.notifications (user_id, created_at DESC);
CREATE UNIQUE INDEX notifications_telegram_tip_idx ON public.notifications (user_id) WHERE kind = 'telegram_tip';

GRANT SELECT ON public.notifications TO authenticated;
GRANT UPDATE (read_at) ON public.notifications TO authenticated;
GRANT ALL ON public.notifications TO service_role;

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Own notifications are readable" ON public.notifications FOR SELECT TO authenticated
  USING (user_id = auth.uid() AND (area <> 'admin' OR public.has_role(auth.uid(), 'admin')));
CREATE POLICY "Own notifications can be marked read" ON public.notifications FOR UPDATE TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.notify_user(_user uuid, _kind text, _title text, _body text, _section text)
RETURNS void LANGUAGE sql SET search_path = public AS $$
  INSERT INTO public.notifications (user_id, kind, title, body, area, section)
  SELECT p.id, _kind, _title, left(_body, 500), 'account', _section
  FROM public.profiles p
  WHERE p.id = _user AND p.id IS DISTINCT FROM auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.notify_admins(_kind text, _title text, _body text, _section text)
RETURNS void LANGUAGE sql SET search_path = public AS $$
  INSERT INTO public.notifications (user_id, kind, title, body, area, section)
  SELECT DISTINCT p.id, _kind, _title, left(_body, 500), 'admin', _section
  FROM public.user_roles r JOIN public.profiles p ON p.id = r.user_id
  WHERE r.role = 'admin' AND p.id IS DISTINCT FROM auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.notification_rub(_amount integer)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT replace(to_char(coalesce(_amount, 0), 'FM999,999,999'), ',', ' ') || ' ₽';
$$;

CREATE OR REPLACE FUNCTION public.notify_request_change()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE label text;
BEGIN
  BEGIN
    IF TG_OP = 'INSERT' THEN
      PERFORM public.notify_admins('request_new', 'Новая заявка', NEW.name || ' — ' || NEW.goal, 'requests');
      PERFORM public.notify_user(NEW.user_id, 'request_new', 'Заявка получена', NEW.goal || '. Юлия свяжется с вами для подтверждения.', 'requests');
    ELSE
      IF NEW.status IS DISTINCT FROM OLD.status THEN
        label := CASE NEW.status WHEN 'new' THEN 'Запись восстановлена' WHEN 'confirmed' THEN 'Запись подтверждена'
          WHEN 'done' THEN 'Мастер-класс состоялся' WHEN 'cancelled' THEN 'Запись отменена' ELSE 'Статус записи изменён' END;
        PERFORM public.notify_user(NEW.user_id, 'request_status', label, NEW.goal, 'requests');
        PERFORM public.notify_admins('request_status', label, NEW.name || ' — ' || NEW.goal, 'requests');
      END IF;
      IF NEW.estimated_price_rub IS DISTINCT FROM OLD.estimated_price_rub AND NEW.estimated_price_rub IS NOT NULL THEN
        PERFORM public.notify_user(NEW.user_id, 'request_price', 'Стоимость изменена',
          NEW.goal || ': ' || public.notification_rub(NEW.estimated_price_rub), 'requests');
        PERFORM public.notify_admins('request_price', 'Стоимость изменена',
          NEW.name || ' — ' || NEW.goal || ': ' || public.notification_rub(NEW.estimated_price_rub), 'requests');
      END IF;
    END IF;
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'notify_request_change: %', SQLERRM;
  END;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.notify_payment_change()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE req record;
BEGIN
  BEGIN
    IF NEW.status = 'succeeded' AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM 'succeeded') THEN
      SELECT user_id, name, goal INTO req FROM public.workshop_requests WHERE id = NEW.request_id;
      IF FOUND THEN
        PERFORM public.notify_user(req.user_id, 'payment', 'Оплата получена',
          public.notification_rub(NEW.amount_rub) || ' — ' || req.goal, 'requests');
        PERFORM public.notify_admins('payment', 'Оплата получена',
          public.notification_rub(NEW.amount_rub) || ' — ' || req.name || ', ' || req.goal, 'requests');
      END IF;
    END IF;
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'notify_payment_change: %', SQLERRM;
  END;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.notify_contact_message()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  BEGIN
    PERFORM public.notify_admins('message', 'Новое сообщение', NEW.name || ': ' || NEW.message, 'messages');
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'notify_contact_message: %', SQLERRM;
  END;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.notify_new_profile()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  BEGIN
    PERFORM public.notify_admins('user_new', 'Новый участник', coalesce(nullif(NEW.full_name, ''), 'Создан новый кабинет'), 'users');
    INSERT INTO public.notifications (user_id, kind, title, body, area, section)
    VALUES (NEW.id, 'telegram_tip', 'Подключите Telegram',
      'Так удобнее: вход без пароля и сообщения о заявке, подтверждении записи и оплате прямо в Telegram.', 'account', 'settings')
    ON CONFLICT DO NOTHING;
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'notify_new_profile: %', SQLERRM;
  END;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.notify_telegram_linked()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  BEGIN
    DELETE FROM public.notifications WHERE user_id = NEW.user_id AND kind = 'telegram_tip';
    INSERT INTO public.notifications (user_id, kind, title, body, area, section)
    SELECT p.id, 'telegram_linked', 'Telegram подключён', 'Уведомления теперь приходят и в чат с ботом.', 'account', 'settings'
    FROM public.profiles p WHERE p.id = NEW.user_id;
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'notify_telegram_linked: %', SQLERRM;
  END;
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.notify_user(uuid, text, text, text, text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.notify_admins(text, text, text, text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.notify_request_change() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.notify_payment_change() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.notify_contact_message() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.notify_new_profile() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.notify_telegram_linked() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER workshop_requests_notify AFTER INSERT OR UPDATE OF status, estimated_price_rub ON public.workshop_requests
  FOR EACH ROW EXECUTE FUNCTION public.notify_request_change();
CREATE TRIGGER workshop_payments_notify AFTER INSERT OR UPDATE OF status ON public.workshop_payments
  FOR EACH ROW EXECUTE FUNCTION public.notify_payment_change();
CREATE TRIGGER contact_messages_notify AFTER INSERT ON public.contact_messages
  FOR EACH ROW EXECUTE FUNCTION public.notify_contact_message();
CREATE TRIGGER profiles_notify AFTER INSERT ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.notify_new_profile();
CREATE TRIGGER telegram_accounts_notify AFTER INSERT ON public.telegram_accounts
  FOR EACH ROW EXECUTE FUNCTION public.notify_telegram_linked();

INSERT INTO public.notifications (user_id, kind, title, body, area, section)
SELECT p.id, 'telegram_tip', 'Подключите Telegram',
  'Так удобнее: вход без пароля и сообщения о заявке, подтверждении записи и оплате прямо в Telegram.', 'account', 'settings'
FROM public.profiles p
WHERE NOT EXISTS (SELECT 1 FROM public.telegram_accounts t WHERE t.user_id = p.id);