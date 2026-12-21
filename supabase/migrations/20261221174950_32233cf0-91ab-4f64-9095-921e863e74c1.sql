ALTER TABLE public.workshop_types
  ADD COLUMN seo_title text,
  ADD COLUMN meta_description text,
  ADD COLUMN h1 text;

UPDATE public.workshop_types SET
  seo_title = 'Мастер-класс по живописи для новичков — первая картина',
  meta_description = 'Запишитесь на мастер-класс по живописи с Юлией Просецкой: подготовим эскиз и материалы, поможем с композицией. Два сеанса — и ваша картина готова.',
  h1 = 'Ваша первая картина — с поддержкой художника'
WHERE goal = 'Попробовать живопись в мастерской';

UPDATE public.workshop_types SET
  seo_title = 'Мастер-класс по живописи в стиле великого художника',
  meta_description = 'Выберите любимого художника и запишитесь на мастер-класс: разберём колорит и мазок, подготовим эскиз и материалы. Создайте свою картину с Юлией Просецкой.',
  h1 = 'Напишите картину в диалоге с любимым мастером'
WHERE goal = 'В стиле великого мастера';

UPDATE public.workshop_types SET
  seo_title = 'Картина для интерьера своими руками — мастер-класс с художником',
  meta_description = 'Запишитесь на мастер-класс и создайте картину для своего интерьера. По фото комнаты подберём палитру и масштаб, подготовим эскиз и все материалы.',
  h1 = 'Картина, созданная для вашего интерьера'
WHERE goal = 'Для интерьера';

UPDATE public.workshop_types SET
  seo_title = 'Творческий подарок — мастер-класс или картина',
  meta_description = 'Выберите творческий подарок и оставьте заявку: время в мастерской по именному сертификату или собственная картина с личной историей.',
  h1 = 'Творческий подарок с личной историей'
WHERE goal = 'В подарок';

UPDATE public.workshop_types SET
  seo_title = 'Написать картину в подарок — мастер-класс с художником',
  meta_description = 'Создайте картину в подарок на мастер-классе с Юлией Просецкой. Продумайте сюжет и палитру, напишите работу с поддержкой художника. Готовую картину упакуем для вручения.',
  h1 = 'Подарите картину, написанную вами'
WHERE goal = 'Картина в подарок';

UPDATE public.workshop_types SET
  seo_title = 'Подарочный сертификат на мастер-класс по живописи',
  meta_description = 'Подарите мастер-класс с Юлией Просецкой: именной сертификат, создание собственной картины и помощь художника. Выберите подарок и оставьте заявку на сайте.',
  h1 = 'Подарите вдохновение и собственную картину'
WHERE goal = 'Мастер-класс в подарок';

UPDATE public.workshop_types SET
  seo_title = 'Индивидуальный мастер-класс по живописи для себя',
  meta_description = 'Запишитесь на мастер-класс для себя: превратите настроение или воспоминание в картину. Художник поможет с эскизом и подготовит материалы, опыт не нужен.',
  h1 = 'Время для себя — и картина с вашей историей'
WHERE goal = 'Для себя и вдохновения';

UPDATE public.workshop_types SET
  seo_title = 'Мастер-класс по живописи для выставки или арт-проекта',
  meta_description = 'Работа над картиной для выставки или проекта с художником: композиция, сложный цвет и авторская подача. Оставьте заявку, чтобы обсудить замысел и записаться.',
  h1 = 'Доведите авторский замысел до сильной картины'
WHERE goal = 'Для выставки или проекта';

UPDATE public.workshop_types SET
  seo_title = 'Групповой мастер-класс по живописи — выбор даты и темы',
  meta_description = 'Выберите дату и тему группового мастер-класса и запишитесь на сайте. Группа до 5 человек, пример картины заранее, материалы и поддержка художника.',
  h1 = 'Напишите картину в небольшой творческой группе'
WHERE goal = 'Записаться в группу';

ALTER TABLE public.workshop_types ALTER COLUMN seo_title SET NOT NULL;
ALTER TABLE public.workshop_types ALTER COLUMN meta_description SET NOT NULL;
ALTER TABLE public.workshop_types ALTER COLUMN h1 SET NOT NULL;

ALTER TABLE public.workshop_types ADD CONSTRAINT workshop_types_seo_title_check CHECK (char_length(seo_title) BETWEEN 2 AND 160);
ALTER TABLE public.workshop_types ADD CONSTRAINT workshop_types_meta_description_check CHECK (char_length(meta_description) BETWEEN 20 AND 320);
ALTER TABLE public.workshop_types ADD CONSTRAINT workshop_types_h1_check CHECK (char_length(h1) BETWEEN 2 AND 160);