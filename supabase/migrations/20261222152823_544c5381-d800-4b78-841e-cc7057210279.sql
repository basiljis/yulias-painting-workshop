ALTER TABLE public.workshop_settings ADD COLUMN IF NOT EXISTS snow_enabled boolean NOT NULL DEFAULT false;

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
    END IF;
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'notify_request_change: %', SQLERRM;
  END;
  RETURN NEW;
END;
$function$;