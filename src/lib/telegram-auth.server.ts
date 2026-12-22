import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

import {
  TELEGRAM_EMAIL_DOMAIN, TELEGRAM_LOGIN_MINUTES, mailTextForTelegram, parseCallback, parseStartToken,
  telegramContact, telegramDisplayName,
} from "@/lib/telegram-auth";
import { botUsername, callTelegram, notifyTelegramAdmins, sendTelegramMessage, telegramToken } from "@/lib/telegram.server";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

function sha256(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

const unavailable = "Вход через Telegram сейчас недоступен. Попробуйте позже или войдите по почте.";

/** Создаёт одноразовую ссылку на бота. Секрет остаётся в браузере; в ссылке — только код для бота. */
export async function startTelegramFlow(purpose: "login" | "link", userId: string | null) {
  if (!telegramToken()) return { ok: false as const, message: "Вход через Telegram пока не подключён." };
  const db = await admin();
  await db.from("telegram_logins").delete().lt("created_at", new Date(Date.now() - 86_400_000).toISOString());

  const username = await botUsername();
  if (!username) return { ok: false as const, message: unavailable };

  const startToken = randomBytes(24).toString("base64url");
  const secret = randomBytes(32).toString("base64url");
  const { data, error } = await db.from("telegram_logins").insert({
    start_token: startToken, poll_hash: sha256(secret), purpose, user_id: userId,
    expires_at: new Date(Date.now() + TELEGRAM_LOGIN_MINUTES * 60_000).toISOString(),
  }).select("id").single();
  if (error || !data) return { ok: false as const, message: unavailable };
  return { ok: true as const, id: data.id, secret, url: `https://t.me/${username}?start=${startToken}` };
}

type TelegramUser = { id: number; first_name?: string | undefined; last_name?: string | undefined; username?: string | undefined };
type TelegramUpdate = {
  message?: { text?: string | undefined; chat?: { id: number; type?: string | undefined } | undefined; from?: TelegramUser | undefined } | undefined;
  callback_query?: { id: string; data?: string | undefined; from: TelegramUser; message?: { message_id: number; chat: { id: number; type?: string | undefined } } | undefined } | undefined;
};

type BotReply = Record<string, unknown> | null;

function say(chatId: number, text: string, extra: Record<string, unknown> = {}): BotReply {
  return { method: "sendMessage", chat_id: chatId, text, ...extra };
}

/**
 * Разбирает сообщение, пришедшее боту. Ответ возвращается телом ответа на запрос Telegram,
 * поэтому бот отвечает, даже если сайт не может сам обратиться к Telegram.
 */
export async function handleTelegramUpdate(update: TelegramUpdate): Promise<BotReply> {
  const db = await admin();
  const now = new Date().toISOString();

  const message = update.message;
  if (message?.chat && message.from && typeof message.text === "string") {
    const chatId = message.chat.id;
    if (message.chat.type !== "private" || message.chat.id !== message.from.id) return null;
    if (!message.text.trim().startsWith("/start")) {
      return say(chatId, "Этот бот присылает уведомления мастерской Юлии Просецкой и помогает войти в кабинет на сайте. Чтобы войти, нажмите «Войти через Telegram» на сайте.");
    }
    const token = parseStartToken(message.text);
    if (!token) {
      return say(chatId, "Здравствуйте! Чтобы войти в кабинет, откройте сайт мастерской и нажмите «Войти через Telegram».");
    }
    const { data: firstOpened } = await db.from("telegram_logins")
      .update({ telegram_id: message.from.id, telegram_username: message.from.username ?? "", telegram_name: telegramDisplayName(message.from), status: "opened" })
      .eq("start_token", token).eq("status", "pending").gt("expires_at", now)
      .select("id, purpose").maybeSingle();
    const retry = firstOpened ? null : await db.from("telegram_logins").select("id, purpose")
      .eq("start_token", token).eq("status", "opened").eq("telegram_id", message.from.id).gt("expires_at", now).maybeSingle();
    const row = firstOpened ?? retry?.data;
    if (!row) return say(chatId, "Ссылка устарела. Вернитесь на сайт и нажмите «Войти через Telegram» ещё раз.");
    const text = row.purpose === "link"
      ? "Привязать этот Telegram к вашему кабинету на сайте мастерской Юлии Просецкой?\n\nПосле этого сюда будут приходить уведомления, а в кабинет можно будет входить через Telegram. Если вы не запрашивали привязку на сайте — нажмите «Отмена»."
      : "Войти в кабинет на сайте мастерской Юлии Просецкой?\n\nЕсли вы не нажимали «Войти через Telegram» на сайте сами — нажмите «Отмена»: кто-то пытается войти от вашего имени.";
    return say(chatId, text, {
      reply_markup: { inline_keyboard: [[
        { text: row.purpose === "link" ? "Привязать" : "Подтвердить вход", callback_data: `ok:${row.id}` },
        { text: "Отмена", callback_data: `no:${row.id}` },
      ]] },
    });
  }

  const callback = update.callback_query;
  if (callback?.message && callback.message.chat.type === "private" && callback.message.chat.id === callback.from.id) {
    const parsed = parseCallback(callback.data ?? "");
    const edit = (text: string): BotReply => ({
      method: "editMessageText", chat_id: callback.message?.chat.id, message_id: callback.message?.message_id, text,
    });
    // Убирает «часики» на кнопке; если сайт не дозвонился до Telegram, они пропадут сами.
    void callTelegram("answerCallbackQuery", { callback_query_id: callback.id });
    if (!parsed) return null;
    if (parsed.action === "no") {
      await db.from("telegram_logins").delete().eq("id", parsed.id).eq("telegram_id", callback.from.id);
      return edit("Отменено. В кабинет никто не вошёл.");
    }
    const { data: row } = await db.from("telegram_logins").update({ status: "confirmed" })
      .eq("id", parsed.id).eq("status", "opened").eq("telegram_id", callback.from.id).gt("expires_at", now)
      .select("id, purpose, user_id, telegram_id, telegram_username, telegram_name").maybeSingle();
    if (!row) return edit("Ссылка устарела. Вернитесь на сайт и попробуйте ещё раз.");
    if (row.purpose === "login") return edit("Готово. Вернитесь на сайт — кабинет откроется сам.");

    // Привязка к уже открытому кабинету выполняется сразу; один Telegram — один кабинет.
    if (!row.user_id || row.telegram_id === null) return edit("Не удалось привязать Telegram. Попробуйте ещё раз с сайта.");
    const { data: taken } = await db.from("telegram_accounts").select("user_id").eq("telegram_id", row.telegram_id).maybeSingle();
    if (taken && taken.user_id !== row.user_id) {
      await db.from("telegram_logins").update({ status: "used", telegram_id: null }).eq("id", row.id);
      return edit("Этот Telegram уже привязан к другому кабинету на сайте. Войдите в него через Telegram.");
    }
    const { error } = await db.from("telegram_accounts").upsert({
      user_id: row.user_id, telegram_id: row.telegram_id, username: row.telegram_username, first_name: row.telegram_name,
    }, { onConflict: "user_id" });
    if (error) return edit("Не удалось привязать Telegram. Попробуйте ещё раз с сайта.");
    await db.from("telegram_logins").update({ status: "used" }).eq("id", row.id);
    return edit("Готово: Telegram привязан. Сюда будут приходить уведомления мастерской.");
  }
  return null;
}

async function loadFlow(id: string, secret: string) {
  const db = await admin();
  const { data: row } = await db.from("telegram_logins")
    .select("id, poll_hash, purpose, status, telegram_id, telegram_username, telegram_name, expires_at").eq("id", id).maybeSingle();
  if (!row) return null;
  const given = Buffer.from(sha256(secret));
  const expected = Buffer.from(row.poll_hash);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  return row;
}

/** Создаёт кабинет человеку, который впервые вошёл через Telegram, и сообщает об этом ему и администраторам. */
async function createTelegramAccount(input: { telegramId: number; username: string; name: string }) {
  const db = await admin();
  const { data, error } = await db.auth.admin.createUser({
    email: `tg-${crypto.randomUUID()}@${TELEGRAM_EMAIL_DOMAIN}`,
    email_confirm: true,
    user_metadata: { full_name: input.name },
  });
  const user = data.user;
  if (error || !user) {
    console.error(`[Telegram auth] create failed: ${error?.code ?? "no user"}`);
    return null;
  }
  const link = await db.from("telegram_accounts").insert({
    user_id: user.id, telegram_id: input.telegramId, username: input.username, first_name: input.name,
  });
  if (link.error) {
    // Параллельный вход уже создал кабинет для этого Telegram: лишний удаляем.
    await db.auth.admin.deleteUser(user.id);
    const { data: existing } = await db.from("telegram_accounts").select("user_id").eq("telegram_id", input.telegramId).maybeSingle();
    return existing ? { userId: existing.user_id, created: false } : null;
  }
  await db.from("profiles").update({ contact: telegramContact(input.username) }).eq("id", user.id);
  return { userId: user.id, created: true };
}

async function announceRegistration(input: { telegramId: number; username: string; name: string }) {
  const { currentSiteOrigin } = await import("@/lib/site-url.server");
  const { ownerNoticeEmail } = await import("@/lib/email-content");
  const { sendTimewebMail } = await import("@/lib/timeweb-mail.server");
  const siteUrl = currentSiteOrigin();
  const notice = ownerNoticeEmail({
    subject: "Новый участник зарегистрировался через Telegram",
    kicker: "Регистрация",
    title: "Новый участник",
    intro: `${input.name} зарегистрировался(ась) на сайте через Telegram.`,
    rows: [["Имя", input.name], ["Telegram", input.username ? `@${input.username}` : "без имени пользователя"]],
    siteUrl,
  });
  await Promise.all([
    sendTelegramMessage(input.telegramId, `${input.name}, добро пожаловать в мастерскую Юлии Просецкой!\n\nВаш кабинет создан. Сюда будут приходить уведомления о заявках, подтверждении записи и оплате.\n\nКабинет: ${siteUrl}/account`),
    notifyTelegramAdmins(mailTextForTelegram(notice.text)),
    sendTimewebMail({ ...notice, notificationId: `telegram-signup-${input.telegramId}` }),
  ]);
}

/**
 * Браузер спрашивает, подтверждён ли вход в Telegram. После подтверждения сервер один раз выдаёт
 * одноразовый код входа Supabase для кабинета, привязанного к этому Telegram.
 */
export async function finishTelegramFlow(id: string, secret: string) {
  const row = await loadFlow(id, secret);
  if (!row || new Date(row.expires_at).getTime() < Date.now()) return { status: "expired" as const };
  if (row.purpose === "link") {
    if (row.status === "used") return row.telegram_id === null ? { status: "taken" as const } : { status: "linked" as const };
    return { status: "pending" as const };
  }
  if (row.status === "used") return { status: "expired" as const };
  if (row.status !== "confirmed" || row.telegram_id === null) return { status: "pending" as const };

  const db = await admin();
  // Код входа выдаётся один раз: второй опрос с тем же секретом уже ничего не получит.
  const { data: claimed } = await db.from("telegram_logins").update({ status: "used" })
    .eq("id", row.id).eq("status", "confirmed").select("id").maybeSingle();
  if (!claimed) return { status: "pending" as const };

  const person = { telegramId: row.telegram_id, username: row.telegram_username, name: row.telegram_name };
  const { data: linked } = await db.from("telegram_accounts").select("user_id").eq("telegram_id", row.telegram_id).maybeSingle();
  const account = linked ? { userId: linked.user_id, created: false } : await createTelegramAccount(person);
  if (!account) return { status: "failed" as const };

  const { data: found } = await db.auth.admin.getUserById(account.userId);
  const email = found.user?.email;
  if (!email) return { status: "failed" as const };
  const { data: link, error } = await db.auth.admin.generateLink({ type: "magiclink", email });
  const tokenHash = link?.properties?.hashed_token;
  if (error || !tokenHash) {
    console.error(`[Telegram auth] sign-in link failed: ${error?.code ?? "no token"}`);
    return { status: "failed" as const };
  }
  if (account.created) {
    const { settleWithin } = await import("@/lib/timeweb-mail.server");
    await settleWithin(announceRegistration(person));
  }
  return { status: "ready" as const, tokenHash };
}
