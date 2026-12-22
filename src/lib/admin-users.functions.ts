import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { canChangeAdmin, createUserSchema, setAdminSchema } from "@/lib/admin-users-schema";

type CallerClient = { rpc: (fn: "has_role", args: { _user_id: string; _role: "admin" }) => PromiseLike<{ data: boolean | null; error: unknown }> };

/** Роль проверяется от имени вызывающего, до любого обращения с правами сервера. */
async function requireAdmin(supabase: CallerClient, userId: string) {
  const { data, error } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (error || data !== true) throw new Error("Forbidden");
}

function parse<T>(schema: { safeParse: (data: unknown) => { success: true; data: T } | { success: false; error: { issues: { message: string }[] } } }, data: unknown) {
  const parsed = schema.safeParse(data);
  if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Проверьте поля");
  return parsed.data;
}

export const getAdminUsers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdmin(context.supabase, context.userId);
    const { listAdminUsers } = await import("@/lib/admin-users.server");
    return listAdminUsers();
  });

export const addUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => parse(createUserSchema, data))
  .handler(async ({ data, context }) => {
    await requireAdmin(context.supabase, context.userId);
    const { createUserByAdmin } = await import("@/lib/admin-users.server");
    return createUserByAdmin(data);
  });

export const changeUserAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => parse(setAdminSchema, data))
  .handler(async ({ data, context }) => {
    await requireAdmin(context.supabase, context.userId);
    if (!canChangeAdmin(context.userId, data.userId, data.isAdmin)) {
      return { ok: false as const, message: "Нельзя снять роль администратора с самого себя." };
    }
    const { setUserAdmin } = await import("@/lib/admin-users.server");
    return setUserAdmin(data.userId, data.isAdmin);
  });
