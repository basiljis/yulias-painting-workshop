CREATE TABLE public.workshop_types (
  goal text PRIMARY KEY,
  sort_order integer NOT NULL,
  description text NOT NULL CHECK (char_length(description) BETWEEN 1 AND 600),
  details text NOT NULL CHECK (char_length(details) BETWEEN 1 AND 3000),
  steps text NOT NULL DEFAULT '' CHECK (char_length(steps) <= 3000),
  capacity_text text NOT NULL CHECK (char_length(capacity_text) BETWEEN 1 AND 120),
  price_rub integer CHECK (price_rub IS NULL OR price_rub > 0),
  image_path text
);
GRANT SELECT ON public.workshop_types TO anon, authenticated;
GRANT UPDATE ON public.workshop_types TO authenticated;
GRANT ALL ON public.workshop_types TO service_role;
ALTER TABLE public.workshop_types ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone reads workshop types" ON public.workshop_types FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Admins update workshop types" ON public.workshop_types FOR UPDATE TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)))
  WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));

INSERT INTO public.workshop_types (goal, sort_order, description, details, steps, capacity_text) VALUES
('Попробовать живопись в мастерской', 1,
 'Подготовим базовый эскиз и палитру, чтобы вы спокойно освоились с материалами и унесли готовую работу.',
 'Создайте свою первую настоящую картину в атмосфере действующей мастерской. Я заранее подготовлю эскиз, помогу с композицией и буду направлять вас на каждом этапе — чтобы работа получилась цельной, даже если вы никогда не держали кисть.',
 E'По вашим задумкам и референсам я готовлю эскиз, и мы вместе его утверждаем.\nК сессии готовы эскиз, грунтованный холст с рисунком, этюдник, палитра, кисти и разбавители.\nЗа два сеанса по 2,5 часа вы создаёте готовую картину с моей помощью.\nВозможен и большой холст — 100 × 100 или 200 × 200 см.\nВ стоимость входят холст или бумага, краски, кисти, палитра и расходные материалы.',
 'Рассчитано на 1–5 человек'),
('В стиле великого мастера', 2,
 'На следующем шаге вы сможете указать художника или прикрепить референс, а я заранее соберу под него палитру.',
 'Почувствуйте манеру Моне, Ван Гога или другого любимого художника. Я заранее разберу колорит и характерный мазок выбранной работы, подготовлю эскиз и помогу вам прожить этот творческий опыт в соавторстве.',
 E'По вашим задумкам и референсам я готовлю эскиз, и мы вместе его утверждаем.\nК сессии готовы эскиз, грунтованный холст с рисунком, этюдник, палитра, кисти и разбавители.\nЗа два сеанса по 2,5 часа вы создаёте готовую картину с моей помощью.\nВозможен и большой холст — 100 × 100 или 200 × 200 см.\nВ стоимость входят холст или бумага, краски, кисти, палитра и расходные материалы.',
 'Рассчитано на 1–5 человек'),
('Для интерьера', 3,
 'На следующем шаге можно будет приложить фото интерьера — это поможет точно попасть в цвета и настроение комнаты.',
 'Напишите картину, которая идеально впишется в ваше пространство. Приложите фото комнаты — я заранее подберу оттенки под стены и мебель, сделаю эскиз в нужном масштабе и помогу создать главный акцент для дома.',
 E'По вашим задумкам и референсам я готовлю эскиз, и мы вместе его утверждаем.\nК сессии готовы эскиз, грунтованный холст с рисунком, этюдник, палитра, кисти и разбавители.\nЗа два сеанса по 2,5 часа вы создаёте готовую картину с моей помощью.\nВозможен и большой холст — 100 × 100 или 200 × 200 см.\nВ стоимость входят холст или бумага, краски, кисти, палитра и расходные материалы.',
 'Рассчитано на 1–5 человек'),
('В подарок', 4,
 'Учтём формат подарка: подготовим именной сертификат на мастер-класс или подарочную упаковку для готовой картины.',
 'Подарите близкому человеку время в мастерской по именному сертификату или напишите картину своими руками. Мы заранее продумаем сюжет, а готовую работу бережно упакуем так, чтобы её было приятно и удобно вручить.',
 E'По вашим задумкам и референсам я готовлю эскиз, и мы вместе его утверждаем.\nК сессии готовы эскиз, грунтованный холст с рисунком, этюдник, палитра, кисти и разбавители.\nЗа два сеанса по 2,5 часа вы создаёте готовую картину с моей помощью.\nВозможен и большой холст — 100 × 100 или 200 × 200 см.\nВ стоимость входят холст или бумага, краски, кисти, палитра и расходные материалы.',
 'Рассчитано на 1–5 человек'),
('Для себя и вдохновения', 5,
 'Помогу перевести ваши чувства и ассоциации в визуальный образ, даже если пока нет чёткой картинки в голове.',
 'Посвятите время себе и выразите на холсте то, что важно именно сейчас. Вместе превратим ваше настроение, воспоминание или абстрактную идею в продуманный эскиз и сильную авторскую работу.',
 E'По вашим задумкам и референсам я готовлю эскиз, и мы вместе его утверждаем.\nК сессии готовы эскиз, грунтованный холст с рисунком, этюдник, палитра, кисти и разбавители.\nЗа два сеанса по 2,5 часа вы создаёте готовую картину с моей помощью.\nВозможен и большой холст — 100 × 100 или 200 × 200 см.\nВ стоимость входят холст или бумага, краски, кисти, палитра и расходные материалы.',
 'Рассчитано на 1–5 человек'),
('Для выставки или проекта', 6,
 'Сфокусируемся на сильной композиции, технике и авторской подаче вашей идеи.',
 'Доведите свой замысел до профессионального звучания под руководством художника. Глубоко проработаем композицию, сложный цвет и выразительность, чтобы картина была готова к экспозиции или частной коллекции.',
 E'По вашим задумкам и референсам я готовлю эскиз, и мы вместе его утверждаем.\nК сессии готовы эскиз, грунтованный холст с рисунком, этюдник, палитра, кисти и разбавители.\nЗа два сеанса по 2,5 часа вы создаёте готовую картину с моей помощью.\nВозможен и большой холст — 100 × 100 или 200 × 200 см.\nВ стоимость входят холст или бумага, краски, кисти, палитра и расходные материалы.',
 'Рассчитано на 1–5 человек'),
('Записаться в группу', 7,
 'На следующем шаге выберите дату с темой и укажите, сколько мест вам нужно.',
 'Присоединяйтесь к небольшой группе из пяти человек: в назначенный день все вместе пишут картину на заданную тему. Тему, описание и пример работы видно заранее — выберите дату, которая вам подходит, и займите место.',
 E'Группа из пяти человек пишет картину на заданную тему в назначенный день.\nТему, описание и пример картины видно заранее при выборе даты.\nМожно занять одно или несколько мест, пока они свободны.\nВ стоимость входят холст или бумага, краски, кисти, палитра и расходные материалы.',
 'Группа из 5 человек');

CREATE TABLE public.page_views (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now(),
  path text NOT NULL CHECK (char_length(path) BETWEEN 1 AND 200),
  referrer_host text NOT NULL DEFAULT '' CHECK (char_length(referrer_host) <= 100),
  device text NOT NULL CHECK (device IN ('desktop', 'tablet', 'mobile')),
  visit_id uuid NOT NULL
);
CREATE INDEX page_views_created_at_idx ON public.page_views (created_at DESC);
GRANT SELECT ON public.page_views TO authenticated;
GRANT ALL ON public.page_views TO service_role;
ALTER TABLE public.page_views ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read page views" ON public.page_views FOR SELECT TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));

CREATE FUNCTION public.admin_site_stats(_days integer DEFAULT 30)
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
  WITH v AS (
    SELECT * FROM public.page_views
    WHERE created_at >= now() - make_interval(days => LEAST(GREATEST(_days, 1), 365))
  )
  SELECT jsonb_build_object(
    'views', (SELECT count(*) FROM v),
    'visits', (SELECT count(DISTINCT visit_id) FROM v),
    'days', COALESCE((SELECT jsonb_agg(jsonb_build_object('day', d, 'views', c, 'visits', u) ORDER BY d)
      FROM (SELECT (created_at AT TIME ZONE 'Europe/Moscow')::date AS d, count(*) AS c, count(DISTINCT visit_id) AS u FROM v GROUP BY 1) s), '[]'::jsonb),
    'pages', COALESCE((SELECT jsonb_agg(jsonb_build_object('name', path, 'views', c) ORDER BY c DESC, path)
      FROM (SELECT path, count(*) AS c FROM v GROUP BY path ORDER BY c DESC, path LIMIT 10) s), '[]'::jsonb),
    'referrers', COALESCE((SELECT jsonb_agg(jsonb_build_object('name', referrer_host, 'views', c) ORDER BY c DESC, referrer_host)
      FROM (SELECT referrer_host, count(DISTINCT visit_id) AS c FROM v WHERE referrer_host <> '' GROUP BY referrer_host ORDER BY c DESC, referrer_host LIMIT 10) s), '[]'::jsonb),
    'devices', COALESCE((SELECT jsonb_agg(jsonb_build_object('name', device, 'views', c) ORDER BY c DESC, device)
      FROM (SELECT device, count(DISTINCT visit_id) AS c FROM v GROUP BY device) s), '[]'::jsonb)
  );
$$;
REVOKE ALL ON FUNCTION public.admin_site_stats(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_site_stats(integer) TO authenticated, service_role;