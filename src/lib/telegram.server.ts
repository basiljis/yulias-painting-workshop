import { createHash } from "node:crypto";

import { currentSiteOrigin } from "@/lib/site-url.server";

type TelegramResult = { ok: boolean; result?: unknown; description?: string };

export function telegramToken() {
  return process.env["TELEGRAM_BOT_TOKEN"] ?? "";
}

/** Секрет, по которому сайт узнаёт настоящие запросы Telegram; выводится из токена бота. */
export function telegramWebhookSecret(token: string) {
  return createHash("sha256").update(`telegram-webhook:${token}`).digest("base64url");
}

/** Обращение к Telegram; токен никогда не попадает в журнал. */
export async function callTelegram(method: string, body: Record<string, unknown>): Promise<TelegramResult> {
  const token = telegramToken();
  if (!token) return { ok: false, description: "TELEGRAM_BOT_TOKEN is not configured" };
  try {
    const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(6000),
    });
    const data = (await response.json().catch(() => null)) as TelegramResult | null;
    if (!data?.ok) console.error(`[Telegram] ${method} failed [${response.status}]: ${data?.description ?? "no body"}`);
    return data ?? { ok: false, description: `HTTP ${response.status}` };
  } catch (error) {
    // В тексте сетевой ошибки может оказаться адрес с токеном, поэтому пишем только её вид.
    console.error(`[Telegram] ${method} failed: ${error instanceof Error ? error.name : "unknown error"}`);
    return { ok: false, description: "network error" };
  }
}

let cachedUsername = "";
let cachedFor = "";

/** Имя бота для ссылки t.me; запрашивается у Telegram один раз на процесс. */
export async function botUsername() {
  const token = telegramToken();
  if (!token) return "";
  if (cachedUsername && cachedFor === token) return cachedUsername;
  const answer = await callTelegram("getMe", {});
  const result = answer.result as { username?: string } | undefined;
  if (!answer.ok || !result?.username) return "";
  cachedUsername = result.username;
  cachedFor = token;
  return cachedUsername;
}

let webhookSetFor = "";

/** Сообщает Telegram адрес сайта, куда присылать ответы людей боту. Адрес — всегда опубликованный сайт. */
export async function ensureTelegramWebhook() {
  const token = telegramToken();
  if (!token || webhookSetFor === token) return;
  const answer = await callTelegram("setWebhook", {
    url: `${currentSiteOrigin()}/api/public/telegram-webhook`,
    secret_token: telegramWebhookSecret(token),
    allowed_updates: ["message", "callback_query"],
  });
  if (answer.ok) webhookSetFor = token;
}

export async function sendTelegramMessage(chatId: number, text: string, extra: Record<string, unknown> = {}) {
  const answer = await callTelegram("sendMessage", { chat_id: chatId, text, link_preview_options: { is_disabled: true }, ...extra });
  return answer.ok;
}

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

/** Сообщение участнику, если к его кабинету привязан Telegram. Ошибки не мешают действию, которое его вызвало. */
export async function notifyTelegramUser(userId: string | null, text: string) {
  if (!userId || !telegramToken()) return false;
  try {
    const db = await admin();
    const { data } = await db.from("telegram_accounts").select("telegram_id").eq("user_id", userId).maybeSingle();
    if (!data) return false;
    return await sendTelegramMessage(data.telegram_id, text);
  } catch (error) {
    console.error(`[Telegram] user notice failed: ${error instanceof Error ? error.name : "unknown error"}`);
    return false;
  }
}

/** Сообщение всем администраторам, которые привязали Telegram в своём кабинете. */
export async function notifyTelegramAdmins(text: string) {
  if (!telegramToken()) return;
  try {
    const db = await admin();
    const { data: roles } = await db.from("user_roles").select("user_id").eq("role", "admin").limit(100);
    const ids = (roles ?? []).map((row) => row.user_id);
    if (!ids.length) return;
    const { data: accounts } = await db.from("telegram_accounts").select("telegram_id").in("user_id", ids);
    await Promise.all((accounts ?? []).map((account) => sendTelegramMessage(account.telegram_id, text)));
  } catch (error) {
    console.error(`[Telegram] admin notice failed: ${error instanceof Error ? error.name : "unknown error"}`);
  }
}
