import { beforeEach, describe, expect, it, vi } from "vitest";
const { db, sent, roleIds } = vi.hoisted(() => {
  const sent: { chat_id: number; text: string }[] = [];
  const roleIds: string[][] = [];
  const db = { from: vi.fn((table: string) => {
    if (table === "user_roles") return { select: () => ({ eq: (column: string, role: string) => ({ limit: async () => {
      if (column !== "role" || role !== "admin") throw Error("role not checked");
      return { data: [{ user_id: "admin-1" }] };
    } }) }) };
    return { select: () => ({
      eq: (_column: string, id: string) => ({ maybeSingle: async () => ({ data: id === "participant-1" ? { telegram_id: 101 } : null }) }),
      in: (_column: string, ids: string[]) => { roleIds.push(ids); return Promise.resolve({ data: [{ telegram_id: 201 }] }); },
    }) };
  }) };
  return { db, sent, roleIds };
});
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: db }));
import { notifyTelegramAdmins, notifyTelegramUser } from "@/lib/telegram.server";
beforeEach(() => {
  sent.length = 0; roleIds.length = 0;
  vi.stubEnv("TELEGRAM_API_KEY", "local-test-connection");
  vi.stubEnv("LOVABLE_API_KEY", "local-test-auth");
  vi.stubGlobal("fetch", vi.fn(async (_input: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body)) as { chat_id: number; text: string };
    sent.push({ chat_id: body.chat_id, text: body.text }); return Response.json({ ok: true, result: {} });
  }));
});
describe("уведомления Telegram", () => {
  it("участнику отправляется сообщение только в Telegram его кабинета", async () => {
    expect(await notifyTelegramUser("participant-1", "Заявка получена")).toBe(true);
    expect(sent).toEqual([{ chat_id: 101, text: "Заявка получена" }]);
    expect(await notifyTelegramUser("unlinked", "Заявка получена")).toBe(false);
    expect(await notifyTelegramUser(null, "Заявка получена")).toBe(false);
    expect(sent).toHaveLength(1);
  });
  it("получатели административного уведомления выбираются только из администраторов", async () => {
    await notifyTelegramAdmins("Новая заявка");
    expect(roleIds).toEqual([["admin-1"]]);
    expect(sent).toEqual([{ chat_id: 201, text: "Новая заявка" }]);
  });
  it("отключённый бот ничего не отправляет", async () => {
    vi.stubEnv("TELEGRAM_API_KEY", "");
    await notifyTelegramAdmins("Новая заявка");
    expect(await notifyTelegramUser("participant-1", "Оплата получена")).toBe(false);
    expect(sent).toHaveLength(0);
  });
});
