import { createServerFn } from "@tanstack/react-start";

import { AUTH_EMAILS_PER_HOUR, passwordResetSchema, signupSchema } from "@/lib/auth-email-schema";

const authKinds = ["auth_signup", "auth_recovery", "auth_existing"];
const tooMany = "Слишком много писем на этот адрес. Попробуйте через час.";

/**
 * Регистрация: аккаунт создаёт сервер, а письмо со ссылкой отправляет сам сайт через Timeweb
 * в оформлении мастерской. Ответ одинаков для новой и уже занятой почты.
 */
export const registerAccount = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => {
    const parsed = signupSchema.safeParse(data);
    if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Проверьте поля");
    return parsed.data;
  })
  .handler(async ({ data }) => {
    const { recentEmailCount, logEmail } = await import("@/lib/email-log.server");
    if ((await recentEmailCount(authKinds, data.email, 60)) >= AUTH_EMAILS_PER_HOUR) return { ok: false as const, message: tooMany };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { currentSiteOrigin } = await import("@/lib/site-url.server");
    const { sendTimewebMail } = await import("@/lib/timeweb-mail.server");
    const { alreadyRegisteredEmail, signupConfirmationEmail } = await import("@/lib/email-content");
    const siteUrl = currentSiteOrigin();
    const { data: link, error } = await supabaseAdmin.auth.admin.generateLink({
      type: "signup", email: data.email, password: data.password, options: { data: { full_name: data.name } },
    });
    const token = link?.properties?.hashed_token;
    if (error || !token) {
      if (error?.code !== "email_exists" && error?.code !== "user_already_exists") {
        console.error(`[auth email] signup failed: ${error?.code ?? "no token"}`);
        return { ok: false as const, message: "Не удалось зарегистрироваться. Проверьте почту и пароль или попробуйте позже." };
      }
      await logEmail("auth_existing", data.email);
      await sendTimewebMail({ to: data.email, ...alreadyRegisteredEmail(siteUrl), notificationId: `auth-existing-${crypto.randomUUID()}` });
      return { ok: true as const };
    }
    await logEmail("auth_signup", data.email);
    const url = `${siteUrl}/auth?token_hash=${encodeURIComponent(token)}&type=email`;
    const result = await sendTimewebMail({ to: data.email, ...signupConfirmationEmail(url, siteUrl), notificationId: `auth-signup-${crypto.randomUUID()}` });
    if (!result.sent) return { ok: false as const, message: "Не удалось отправить письмо. Попробуйте позже." };
    return { ok: true as const };
  });

/** Письмо для нового пароля. Ответ не раскрывает, зарегистрирована ли почта. */
export const requestPasswordReset = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => {
    const parsed = passwordResetSchema.safeParse(data);
    if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Проверьте почту");
    return parsed.data;
  })
  .handler(async ({ data }) => {
    const { recentEmailCount, logEmail } = await import("@/lib/email-log.server");
    if ((await recentEmailCount(authKinds, data.email, 60)) >= AUTH_EMAILS_PER_HOUR) return { ok: false as const, message: tooMany };
    await logEmail("auth_recovery", data.email);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: link, error } = await supabaseAdmin.auth.admin.generateLink({ type: "recovery", email: data.email });
    const token = link?.properties?.hashed_token;
    if (error || !token) return { ok: true as const };
    const { currentSiteOrigin } = await import("@/lib/site-url.server");
    const { sendTimewebMail } = await import("@/lib/timeweb-mail.server");
    const { passwordResetEmail } = await import("@/lib/email-content");
    const siteUrl = currentSiteOrigin();
    const url = `${siteUrl}/reset-password?token_hash=${encodeURIComponent(token)}&type=recovery`;
    await sendTimewebMail({ to: data.email, ...passwordResetEmail(url, siteUrl), notificationId: `auth-recovery-${crypto.randomUUID()}` });
    return { ok: true as const };
  });
