ALTER TABLE public.workshop_requests
  ADD COLUMN IF NOT EXISTS purpose text,
  ADD COLUMN IF NOT EXISTS idea text,
  ADD COLUMN IF NOT EXISTS details_submitted_at timestamptz;

ALTER TABLE public.workshop_requests
  ADD CONSTRAINT workshop_requests_purpose_length CHECK (purpose IS NULL OR char_length(purpose) <= 120),
  ADD CONSTRAINT workshop_requests_idea_length CHECK (idea IS NULL OR char_length(idea) <= 2000);

CREATE OR REPLACE FUNCTION public.notify_request_change()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE label text; note text;
BEGIN
  BEGIN
    IF TG_OP = 'INSERT' THEN
      PERFORM public.notify_admins('request_new', 'Новая заявка', NEW.name || ' — ' || NEW.goal, 'requests');
      PERFORM public.notify_user(NEW.user_id, 'request_new', 'Заявка получена', NEW.goal || '. Юлия свяжется с вами для подтверждения.', 'requests');
    ELSE
      IF NEW.status IS DISTINCT FROM OLD.status THEN
        label := CASE NEW.status WHEN 'new' THEN 'Запись восстановлена' WHEN 'confirmed' THEN 'Запись подтверждена'
          WHEN 'done' THEN 'Мастер-класс состоялся' WHEN 'cancelled' THEN 'Запись отменена' ELSE 'Статус записи изменён' END;
        note := CASE WHEN NEW.status = 'confirmed' AND COALESCE(NEW.estimated_price_rub, 0) > 0
          THEN NEW.goal || '. Ссылка на оплату — в разделе «Мои мастер-классы».' ELSE NEW.goal END;
        PERFORM public.notify_user(NEW.user_id, 'request_status', label, note, 'requests');
        PERFORM public.notify_admins('request_status', label, NEW.name || ' — ' || NEW.goal, 'requests');
      END IF;
      IF NEW.estimated_price_rub IS DISTINCT FROM OLD.estimated_price_rub AND NEW.estimated_price_rub IS NOT NULL THEN
        PERFORM public.notify_user(NEW.user_id, 'request_price', 'Стоимость изменена',
          NEW.goal || ': ' || public.notification_rub(NEW.estimated_price_rub), 'requests');
        PERFORM public.notify_admins('request_price', 'Стоимость изменена',
          NEW.name || ' — ' || NEW.goal || ': ' || public.notification_rub(NEW.estimated_price_rub), 'requests');
      END IF;
      IF NEW.details_submitted_at IS DISTINCT FROM OLD.details_submitted_at AND NEW.details_submitted_at IS NOT NULL THEN
        PERFORM public.notify_admins('request_details', 'Участник рассказал о замысле',
          NEW.name || ' — ' || NEW.goal || COALESCE(': ' || NULLIF(NEW.purpose, ''), ''), 'requests');
      END IF;
    END IF;
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'notify_request_change: %', SQLERRM;
  END;
  RETURN NEW;
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.notify_request_change() FROM PUBLIC, anon, authenticated;