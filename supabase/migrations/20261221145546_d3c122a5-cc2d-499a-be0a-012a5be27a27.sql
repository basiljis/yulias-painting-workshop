ALTER TABLE public.workshop_types
  ADD COLUMN IF NOT EXISTS image_title text,
  ADD COLUMN IF NOT EXISTS image_author text,
  ADD COLUMN IF NOT EXISTS image_year text,
  ADD COLUMN IF NOT EXISTS second_image_title text,
  ADD COLUMN IF NOT EXISTS second_image_author text,
  ADD COLUMN IF NOT EXISTS second_image_year text;

ALTER TABLE public.workshop_types
  DROP CONSTRAINT IF EXISTS workshop_types_image_caption_length_check;

ALTER TABLE public.workshop_types
  ADD CONSTRAINT workshop_types_image_caption_length_check CHECK (
    (image_title IS NULL OR char_length(image_title) <= 160)
    AND (image_author IS NULL OR char_length(image_author) <= 120)
    AND (image_year IS NULL OR char_length(image_year) <= 20)
    AND (second_image_title IS NULL OR char_length(second_image_title) <= 160)
    AND (second_image_author IS NULL OR char_length(second_image_author) <= 120)
    AND (second_image_year IS NULL OR char_length(second_image_year) <= 20)
  );