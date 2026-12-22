import type { z } from "zod";

import type { AdminUser, createUserSchema } from "@/lib/admin-users-schema";
import { visibleEmail } from "@/lib/telegram-auth";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

/** Все пользователи сайта с ролью и числом заявок. Вызывать только после проверки роли администратора. */
export async function listAdminUsers(): Promise<AdminUser[]> {
  const db = await admin();
  const accounts = [];
  for (let page = 1; page <= 10; page += 1) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw new Error("Не удалось загрузить пользователей");
    accounts.push(...data.users);
    if (data.users.length < 1000) break;
  }
  const [profiles, roles, requests, telegram] = await Promise.all([
    db.from("profiles").select("id, full_name, contact").limit(10_000),
    db.from("user_roles").select("user_id").eq("role", "admin").limit(1000),
    db.from("workshop_requests").select("user_id").not("user_id", "is", null).limit(10_000),
    db.from("telegram_accounts").select("user_id, username").limit(10_000),
  ]);
  const telegramById = new Map((telegram.data ?? []).map((row) => [row.user_id, row.username ? `@${row.username}` : "Telegram"]));
  const profileById = new Map((profiles.data ?? []).map((row) => [row.id, row]));
  const admins = new Set((roles.data ?? []).map((row) => row.user_id));
  const counts = new Map<string, number>();
  for (const row of requests.data ?? []) {
    if (row.user_id) counts.set(row.user_id, (counts.get(row.user_id) ?? 0) + 1);
  }
  return accounts
    .map((account) => {
      const profile = profileById.get(account.id);
      return {
        id: account.id,
        email: visibleEmail(account.email ?? ""),
        name: profile?.full_name ?? "",
        contact: profile?.contact ?? "",
        telegram: telegramById.get(account.id) ?? "",
        createdAt: account.created_at,
        lastSignInAt: account.last_sign_in_at ?? null,
        confirmed: Boolean(account.email_confirmed_at),
        isAdmin: admins.has(account.id),
        requestCount: counts.get(account.id) ?? 0,
      };
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/**
 * Роль хранится в user_roles; admin_emails держим в согласии с ней, потому что триггер
 * handle_auth_user выдаёт роль по этому списку при каждом обновлении аккаунта.
 */
export async function setUserAdmin(userId: string, isAdmin: boolean) {
  const db = await admin();
  const { data, error } = await db.auth.admin.getUserById(userId);
  const email = data.user?.email?.toLowerCase();
  if (error || !email) return { ok: false as const, message: "Пользователь не найден." };
  if (isAdmin) {
    const role = await db.from("user_roles").upsert({ user_id: userId, role: "admin" }, { onConflict: "user_id,role", ignoreDuplicates: true });
    const list = await db.from("admin_emails").upsert({ email }, { onConflict: "email", ignoreDuplicates: true });
    if (role.error || list.error) return { ok: false as const, message: "Не удалось назначить администратора." };
  } else {
    const list = await db.from("admin_emails").delete().eq("email", email);
    const role = await db.from("user_roles").delete().eq("user_id", userId).eq("role", "admin");
    if (role.error || list.error) return { ok: false as const, message: "Не удалось снять роль администратора." };
  }
  return { ok: true as const };
}

/** Создаёт аккаунт с подтверждённой почтой и отправляет человеку письмо со ссылкой для своего пароля. */
export async function createUserByAdmin(input: z.infer<typeof createUserSchema>) {
  const db = await admin();
  const { data, error } = await db.auth.admin.createUser({
    email: input.email,
    ...(input.password ? { password: input.password } : {}),
    email_confirm: true,
    user_metadata: { full_name: input.name },
  });
  const user = data.user;
  if (error || !user) {
    const exists = error?.code === "email_exists" || error?.code === "user_already_exists";
    if (!exists) console.error(`[admin users] create failed: ${error?.code ?? "no user"}`);
    return { ok: false as const, message: exists ? "Пользователь с такой почтой уже есть." : "Не удалось создать пользователя." };
  }
  if (input.contact) await db.from("profiles").update({ contact: input.contact }).eq("id", user.id);
  if (input.isAdmin) await setUserAdmin(user.id, true);

  let emailSent = false;
  const { data: link } = await db.auth.admin.generateLink({ type: "recovery", email: input.email });
  const token = link?.properties?.hashed_token;
  if (token) {
    const { currentSiteOrigin } = await import("@/lib/site-url.server");
    const { sendTimewebMail } = await import("@/lib/timeweb-mail.server");
    const { accountCreatedEmail } = await import("@/lib/email-content");
    const siteUrl = currentSiteOrigin();
    const url = `${siteUrl}/reset-password?token_hash=${encodeURIComponent(token)}&type=recovery`;
    const result = await sendTimewebMail({ to: input.email, ...accountCreatedEmail(input.name, url, siteUrl), notificationId: `auth-invite-${user.id}` });
    emailSent = result.sent;
  }
  return { ok: true as const, id: user.id, emailSent };
}
