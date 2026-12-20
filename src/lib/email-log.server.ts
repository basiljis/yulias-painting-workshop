async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

/** В журнале хранится не адрес, а его отпечаток: этого достаточно, чтобы считать письма. */
async function hashRecipient(recipient: string) {
  const bytes = new TextEncoder().encode(recipient.trim().toLowerCase());
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/**
 * Занимает право отправить письмо с этим ключом. Возвращает false, если такое письмо уже
 * отправлялось, — так одно событие (оплата, смена статуса) не порождает два письма.
 */
export async function claimEmail(kind: string, dedupeKey: string, recipient: string) {
  const db = await admin();
  const { error } = await db.from("email_log").insert({ kind, dedupe_key: dedupeKey, recipient_hash: await hashRecipient(recipient) });
  return !error;
}

/** Освобождает ключ, если письмо отправить не удалось, чтобы его можно было отправить позже. */
export async function releaseEmail(dedupeKey: string) {
  const db = await admin();
  await db.from("email_log").delete().eq("dedupe_key", dedupeKey);
}

/** Сколько писем этого вида ушло на адрес за последние минуты; защищает чужую почту от потока писем. */
export async function recentEmailCount(kinds: string[], recipient: string, minutes: number) {
  const db = await admin();
  const since = new Date(Date.now() - minutes * 60_000).toISOString();
  const { count } = await db.from("email_log").select("id", { count: "exact", head: true })
    .eq("recipient_hash", await hashRecipient(recipient)).in("kind", kinds).gte("created_at", since);
  return count ?? 0;
}

export async function logEmail(kind: string, recipient: string) {
  const db = await admin();
  await db.from("email_log").insert({ kind, recipient_hash: await hashRecipient(recipient) });
}
