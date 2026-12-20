ALTER TABLE public.workshop_types
  ADD COLUMN note text NOT NULL DEFAULT '' CHECK (char_length(note) <= 120),
  ADD COLUMN tags text[] NOT NULL DEFAULT '{}' CHECK (tags <@ ARRAY['Индивидуальный','Для семьи','Групповой','Для новичков','Продвинутый','По своему референсу','Для интерьера','В подарок']::text[]),
  ADD COLUMN is_published boolean NOT NULL DEFAULT true,
  ADD CONSTRAINT workshop_types_goal_length CHECK (char_length(goal) BETWEEN 2 AND 120);

UPDATE public.workshop_types SET note = 'Первый опыт · без подготовки', tags = ARRAY['Индивидуальный','Для новичков'] WHERE goal = 'Попробовать живопись в мастерской';
UPDATE public.workshop_types SET note = 'Диалог с искусством · техника мастера', tags = ARRAY['Индивидуальный','Для семьи','По своему референсу'] WHERE goal = 'В стиле великого мастера';
UPDATE public.workshop_types SET note = 'Под ваш дом · точная палитра', tags = ARRAY['Индивидуальный','Для семьи','По своему референсу','Для интерьера'] WHERE goal = 'Для интерьера';
UPDATE public.workshop_types SET note = 'Картина или сертификат · упаковка', tags = ARRAY['Индивидуальный','Для семьи','Для новичков','В подарок'] WHERE goal = 'В подарок';
UPDATE public.workshop_types SET note = 'Личный сюжет · перезагрузка', tags = ARRAY['Индивидуальный','Для новичков','По своему референсу'] WHERE goal = 'Для себя и вдохновения';
UPDATE public.workshop_types SET note = 'От идеи к галерейному уровню', tags = ARRAY['Индивидуальный','Продвинутый','По своему референсу'] WHERE goal = 'Для выставки или проекта';
UPDATE public.workshop_types SET note = 'Заданная тема · конкретные даты', tags = ARRAY['Групповой','Для новичков'] WHERE goal = 'Записаться в группу';

GRANT INSERT, DELETE ON public.workshop_types TO authenticated;
DROP POLICY "Anyone reads workshop types" ON public.workshop_types;
CREATE POLICY "Public published workshop types" ON public.workshop_types FOR SELECT TO anon USING (is_published);
CREATE POLICY "Published or admin workshop types" ON public.workshop_types FOR SELECT TO authenticated
  USING (is_published OR (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Admins create workshop types" ON public.workshop_types FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Admins delete workshop types" ON public.workshop_types FOR DELETE TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));

CREATE TABLE public.payment_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  yookassa_enabled boolean NOT NULL DEFAULT false,
  yookassa_shop_id text NOT NULL DEFAULT '' CHECK (yookassa_shop_id ~ '^[0-9]{0,20}$')
);
GRANT SELECT, UPDATE ON public.payment_settings TO authenticated;
GRANT ALL ON public.payment_settings TO service_role;
ALTER TABLE public.payment_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read payment settings" ON public.payment_settings FOR SELECT TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Admins update payment settings" ON public.payment_settings FOR UPDATE TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)))
  WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));
INSERT INTO public.payment_settings (id) VALUES (true);