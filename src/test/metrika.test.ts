import { describe, expect, it, vi } from "vitest";

import { metrikaHeadScript } from "@/components/YandexMetrika";

describe("Яндекс Метрика", () => {
  function counter() {
    const callbacks = new Map<string, (event: { detail: { enabled: boolean; url: string; referrer: string } }) => void>();
    const ym = vi.fn();
    const appendChild = vi.fn();
    const w = { ym, addEventListener: (name: string, callback: (event: { detail: { enabled: boolean; url: string; referrer: string } }) => void) => callbacks.set(name, callback) };
    const d = { createElement: () => ({}), head: { appendChild } };
    new Function("window", "document", metrikaHeadScript)(w, d);
    const send = (enabled: boolean, url = "https://prosetskaya.pro/contacts") => callbacks.get("workshop-metrika")?.({ detail: { enabled, url, referrer: "" } });
    return { send, ym, appendChild };
  }

  it("не загружает счётчик до согласия или после отказа", () => {
    const { send, ym, appendChild } = counter();
    send(false);
    expect(appendChild).not.toHaveBeenCalled();
    expect(ym).not.toHaveBeenCalled();
  });

  it("после согласия считает переходы без повторной загрузки и без записи сеансов", () => {
    const { send, ym, appendChild } = counter();
    send(true);
    send(true, "https://prosetskaya.pro/workshops/Для%20интерьера");
    expect(appendChild).toHaveBeenCalledTimes(1);
    expect(ym).toHaveBeenCalledWith(115239540, "init", expect.objectContaining({ webvisor: false }));
    expect(ym).toHaveBeenCalledWith(115239540, "hit", "https://prosetskaya.pro/workshops/Для%20интерьера", { referrer: "" });
  });

  it("отключается при отзыве согласия и снова включается только после разрешения", () => {
    const { send, ym } = counter();
    send(true);
    send(false);
    expect(ym).toHaveBeenLastCalledWith(115239540, "destruct");
    send(true);
    expect(ym.mock.calls.filter((call) => call[1] === "init")).toHaveLength(2);
  });
});