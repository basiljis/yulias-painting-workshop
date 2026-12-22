import { AUTH_EMAILS_PER_HOUR } from "@/lib/auth-email-schema";
import { signupConfirmationEmail } from "@/lib/email-content";
import { logEmail, recentEmailCount } from "@/lib/email-log.server";
import { currentSiteOrigin } from "@/lib/site-url.server";
import { sendTimewebMail } from "@/lib/timeweb-mail.server";

const authKinds = ["auth_signup", "auth_recovery", "auth_existing"];

type Result = { ok: true; userId: string; token: string } | { ok: false; message: string };

/**
 * Кабинет для человека, который записывается впервые. Вызывается только после того, как вход
 * с этой почтой и паролем в браузере не удался: чужой подтверждённый кабинет к заявке не привязывается.
 */
export async function createBookingAccount(name: string, email: string, password: string): Promise<Result> {
  if ((await recentEmailCount(authKinds, email, 60)) >= AUTH_EMAILS_PER_HOUR) {
    return { ok: false, message: "На эту почту уже отправлено несколько писем. Откройте ссылку из письма или попробуйте через час." };
  }
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: link, error } = await supabaseAdmin.auth.admin.generateLink({
    type: "signup", email, password, options: { data: { full_name: name } },
  });
  const token = link?.properties?.hashed_token;
  const userId = link?.user?.id;
  if (error || !token || !userId) {
    if (error?.code === "email_exists" || error?.code === "user_already_exists") {
      return { ok: false, message: "Не удалось войти с этой почтой и паролем. Если кабинет у вас уже есть, проверьте пароль или восстановите его на странице входа." };
    }
    console.error(`[booking account] signup failed: ${error?.code ?? "no token"}`);
    return { ok: false, message: "Не удалось создать личный кабинет. Проверьте почту и пароль или попробуйте позже." };
  }
  return { ok: true, userId, token };
}

/** Письмо со ссылкой, которая подтверждает почту и открывает кабинет с новой записью. */
export async function sendBookingConfirmation(email: string, token: string) {
  const siteUrl = currentSiteOrigin();
  await logEmail("auth_signup", email);
  const url = `${siteUrl}/auth?token_hash=${encodeURIComponent(token)}&type=email`;
  await sendTimewebMail({ to: email, ...signupConfirmationEmail(url, siteUrl), notificationId: `auth-signup-${crypto.randomUUID()}` });
}
