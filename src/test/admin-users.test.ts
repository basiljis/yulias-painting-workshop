import { describe, expect, it } from "vitest";

import { canChangeAdmin, createUserSchema, userExportHeader, userExportRow } from "@/lib/admin-users-schema";

describe("управление пользователями", () => {
  it("не даёт администратору снять роль с самого себя", () => {
    expect(canChangeAdmin("a", "a", false)).toBe(false);
    expect(canChangeAdmin("a", "b", false)).toBe(true);
    expect(canChangeAdmin("a", "a", true)).toBe(true);
  });

  it("разрешает добавить пользователя без пароля, но не с коротким паролем", () => {
    const parsed = createUserSchema.parse({ name: " Анна ", email: " Anna@Example.com " });
    expect(parsed).toEqual({ name: "Анна", email: "anna@example.com", contact: "", password: "", isAdmin: false });
    expect(createUserSchema.safeParse({ name: "Анна", email: "anna@example.com", password: "1234567" }).success).toBe(false);
    expect(createUserSchema.safeParse({ name: "", email: "anna@example.com" }).success).toBe(false);
  });

  it("выгружает в Excel имя, почту, роль и число заявок", () => {
    const row = userExportRow({
      id: "1", email: "anna@example.com", name: "Анна", contact: "anna@example.com",
      createdAt: "2026-12-22T06:00:00Z", lastSignInAt: null, confirmed: true, isAdmin: true, requestCount: 2, telegram: "@anna",
    });
    expect(row).toHaveLength(userExportHeader.length);
    expect(row).toEqual(["Анна", "anna@example.com", "", "Администратор", "Да", "22.12.2026", "", 2, "@anna"]);
  });
});
