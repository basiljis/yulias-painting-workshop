ALTER TABLE public.payment_settings
  ADD COLUMN prepayment_timing text NOT NULL DEFAULT 'after_confirmation' CHECK (prepayment_timing IN ('on_booking', 'after_confirmation')),
  ADD COLUMN prepayment_percent integer NOT NULL DEFAULT 50 CHECK (prepayment_percent BETWEEN 1 AND 100);

CREATE TABLE public.workshop_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL REFERENCES public.workshop_requests(id) ON DELETE CASCADE,
  amount_rub integer NOT NULL CHECK (amount_rub > 0),
  kind text NOT NULL CHECK (kind IN ('prepayment', 'balance')),
  method text NOT NULL CHECK (method IN ('yookassa', 'manual')),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'succeeded', 'canceled')),
  provider_payment_id text UNIQUE,
  confirmation_url text,
  note text NOT NULL DEFAULT '' CHECK (char_length(note) <= 200),
  created_at timestamptz NOT NULL DEFAULT now(),
  paid_at timestamptz
);
CREATE INDEX workshop_payments_request_id_idx ON public.workshop_payments (request_id);

GRANT SELECT, INSERT, DELETE ON public.workshop_payments TO authenticated;
GRANT ALL ON public.workshop_payments TO service_role;
ALTER TABLE public.workshop_payments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Participants read own payments" ON public.workshop_payments FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.workshop_requests r WHERE r.id = request_id AND r.user_id = (SELECT auth.uid())));
CREATE POLICY "Admins read payments" ON public.workshop_payments FOR SELECT TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Admins record manual payments" ON public.workshop_payments FOR INSERT TO authenticated
  WITH CHECK (method = 'manual' AND status = 'succeeded' AND provider_payment_id IS NULL
    AND (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Admins delete manual payments" ON public.workshop_payments FOR DELETE TO authenticated
  USING (method = 'manual' AND (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));