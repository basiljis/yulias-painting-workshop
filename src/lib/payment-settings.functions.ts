import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Сообщает администратору только то, задан ли секретный ключ ЮKassa; само значение не покидает сервер. */
export const getYookassaKeyStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (error || data !== true) throw new Error("Forbidden");
    return { secretKeySet: Boolean(process.env["YOOKASSA_SECRET_KEY"]) };
  });
