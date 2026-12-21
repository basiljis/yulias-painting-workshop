CREATE OR REPLACE FUNCTION public.workshop_slug(_name text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT COALESCE(NULLIF(trim(both '-' from regexp_replace(
    translate(
      replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(
        lower(_name),
        'щ', 'shch'), 'ж', 'zh'), 'х', 'kh'), 'ц', 'ts'), 'ч', 'ch'), 'ш', 'sh'), 'ю', 'yu'), 'я', 'ya'), 'ъ', ''), 'ь', ''),
      'абвгдеёзийклмнопрстуфыэ',
      'abvgdeeziyklmnoprstufye'),
    '[^a-z0-9]+', '-', 'g')), ''), 'workshop');
$$;

ALTER TABLE public.workshop_types ADD COLUMN slug text;

CREATE OR REPLACE FUNCTION public.set_workshop_type_slug()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  base text;
  candidate text;
  n integer := 1;
BEGIN
  IF TG_OP = 'UPDATE' AND OLD.slug IS NOT NULL THEN
    NEW.slug := OLD.slug;
    RETURN NEW;
  END IF;
  base := left(public.workshop_slug(COALESCE(NULLIF(NEW.slug, ''), NEW.goal)), 80);
  candidate := base;
  WHILE EXISTS (SELECT 1 FROM public.workshop_types t WHERE t.slug = candidate AND t.goal <> NEW.goal) LOOP
    n := n + 1;
    candidate := base || '-' || n;
  END LOOP;
  NEW.slug := candidate;
  RETURN NEW;
END;
$$;

CREATE TRIGGER workshop_types_set_slug
BEFORE INSERT OR UPDATE ON public.workshop_types
FOR EACH ROW EXECUTE FUNCTION public.set_workshop_type_slug();

UPDATE public.workshop_types SET slug = NULL WHERE slug IS NULL;

ALTER TABLE public.workshop_types ALTER COLUMN slug SET NOT NULL;
ALTER TABLE public.workshop_types ADD CONSTRAINT workshop_types_slug_key UNIQUE (slug);
ALTER TABLE public.workshop_types ADD CONSTRAINT workshop_types_slug_check CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND char_length(slug) <= 100);