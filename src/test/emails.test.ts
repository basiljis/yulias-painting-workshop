import { describe, expect, it } from "vitest";

import { ownerNoticeEmail, signupConfirmationEmail, passwordResetEmail, paymentReceivedEmail, requestReceivedEmail, requestStatusEmail } from "@/lib/email-content";
import { renderEmail } from "@/lib/email-templates";
import { paymentPlan } from "@/lib/payment-plan";
import { defaultSiteOrigin, resolveSiteOrigin } from "@/lib/site-url";
import { buildTimewebMessage } from "@/lib/timeweb-mail.server";

const site = "https://prosetskaya.pro";
const request = { id: "11111111-1111-4111-8111-111111111111", name: "Анна", title: "Для интерьера", date: "2026-12-27", participantCount: 1, priceRub: 35000 };
const plan = (status: string, paidRub: number, timing = "after_confirmation") =>
  paymentPlan({ status, totalRub: 35000, paidRub, timing, prepaymentPercent: 50 });

describe("Письма мастерской", () => {
  it("уходят с ящика мастерской тому, кому адресованы", () => {
    const message = buildTimewebMessage({ to: "anna@example.com", subject: "Тема", text: "Текст", html: "<p>Текст</p>", notificationId: "payment-1" });
    expect(message.from).toContain("info@prosetskaya.ru");
    expect(message.to).toBe("anna@example.com");
    expect(message.html).toBe("<p>Текст</p>");
  });

  it("указывает второй день группового занятия в письме", () => {
    const message = requestReceivedEmail({ ...request, secondDate: "2026-12-30" }, plan("new", 0), site);
    expect(message.text).toContain("Второй день");
    expect(message.text).toContain("30 декабря 2026");
  });

  it("не дают тексту посетителя стать разметкой письма", () => {
    const { html } = renderEmail({
      preheader: "", kicker: "Сообщение", title: "Новое сообщение", siteUrl: site,
      paragraphs: [], rows: [["Сообщение", '<img src=x onerror="alert(1)"><a href="https://evil.example">ссылка</a>']],
    });
    expect(html).not.toContain("<img");
    expect(html).not.toContain('href="https://evil.example"');
    expect(html).toContain("&lt;img");
  });

  it("ведут по ссылкам только на адреса самого сайта", () => {
    expect(resolveSiteOrigin("https://prosetskaya.pro", null)).toBe("https://prosetskaya.pro");
    expect(resolveSiteOrigin("https://evil.example", null)).toBe(defaultSiteOrigin);
    expect(resolveSiteOrigin("https://evil.lovable.app", "https://prosetskaya.pro")).toBe("https://prosetskaya.pro");
    expect(resolveSiteOrigin("http://prosetskaya.pro", null)).toBe(defaultSiteOrigin);
    expect(resolveSiteOrigin(null, "https://prosetskaya.pro")).toBe("https://prosetskaya.pro");
  });

  it("ссылки на документы всегда ведут на prosetskaya.pro, даже из предпросмотра", () => {
    const preview = "https://yulias-painting-workshop.lovable.app";
    const message = requestReceivedEmail(request, plan("new", 0), preview);
    expect(defaultSiteOrigin).toBe("https://prosetskaya.pro");
    for (const path of ["rules", "privacy", "payment"]) {
      expect(message.html).toContain(`${site}/${path}`);
      expect(message.text).toContain(`${site}/${path}`);
      expect(message.html).not.toContain(`${preview}/${path}`);
      expect(message.text).not.toContain(`${preview}/${path}`);
    }
  });

  it("заменяет localhost и предпросмотр во всех кнопках, сохраняя код нового пароля", () => {
    for (const origin of ["http://localhost:8080", "https://yulias-painting-workshop.lovable.app", "https://evil.example"]) {
      expect(resolveSiteOrigin(origin, origin)).toBe(site);
      const messages = [
        ownerNoticeEmail({ subject: "Тест", kicker: "Тест", title: "Тест", intro: "Тест", rows: [], siteUrl: origin }),
        passwordResetEmail(`${origin}/reset-password?token_hash=abc&type=recovery`, origin),
        signupConfirmationEmail(`${origin}/auth?token_hash=abc&type=email`, origin),
        requestReceivedEmail(request, plan("new", 0, "on_booking"), origin),
      ];
      for (const message of messages) {
        expect(message.html).not.toContain(origin);
        expect(message.text).not.toContain(origin);
      }
      expect(messages[1]?.text).toContain(`${site}/reset-password?token_hash=abc&type=recovery`);
      expect(messages[0]?.html).toContain(`${site}/admin`);
    }
  });

  it("письмо о новом пароле содержит ссылку на страницу нового пароля", () => {
    const link = `${site}/reset-password?token_hash=abc&type=recovery`;
    const message = passwordResetEmail(link, site);
    expect(message.html).toContain(`href="${link.replace("&", "&amp;")}"`);
    expect(message.text).toContain(link);
  });

  it("после заявки не предлагает оплату, пока Юлия не подтвердила запись", () => {
    const waiting = requestReceivedEmail(request, plan("new", 0), site);
    expect(waiting.html).not.toContain("/pay/");
    const immediate = requestReceivedEmail(request, plan("new", 0, "on_booking"), site);
    expect(immediate.html).toContain(`${site}/pay/${request.id}`);
    expect(immediate.text).toContain("17 500 ₽");
  });

  it("при подтверждении зовёт внести предоплату 50%, при отмене напоминает, что она не возвращается", () => {
    const confirmed = requestStatusEmail("confirmed", request, plan("confirmed", 0), site);
    expect(confirmed?.text).toContain("17 500 ₽");
    expect(confirmed?.html).toContain(`${site}/pay/${request.id}`);
    // Этот же текст уходит в Telegram: ссылка на оплату должна быть и в нём.
    expect(confirmed?.text).toContain(`${site}/pay/${request.id}`);
    const cancelled = requestStatusEmail("cancelled", request, plan("cancelled", 17500), site);
    expect(cancelled?.text).toContain("предоплата при отмене не возвращается");
    expect(requestStatusEmail("new", request, plan("new", 0), site)).toBeNull();
  });

  it("в письме об оплате видно, сколько оплачено и сколько осталось", () => {
    const partial = paymentReceivedEmail({ request, amountRub: 17500, kind: "prepayment", plan: plan("confirmed", 17500), siteUrl: site });
    expect(partial.text).toContain("17 500 ₽ из 35 000 ₽");
    expect(partial.text).toContain("Осталось: 17 500 ₽");
    const full = paymentReceivedEmail({ request, amountRub: 17500, kind: "balance", plan: plan("confirmed", 35000), siteUrl: site });
    expect(full.text).toContain("35 000 ₽ из 35 000 ₽");
    expect(full.html).not.toContain("/pay/");
  });
});


it("сохраняет дни, меньшую картину и её стоимость в уведомлении участнику", () => {
  const message = requestReceivedEmail({ ...request, date: null, sessionDays: 1, paintingSize: "small", priceRub: 17500 }, null, site);
  expect(message.text).toContain("1 день");
  expect(message.text).toContain("3,5 часа");
  expect(message.text).toContain("кофе и перекусом");
  expect(message.text).toContain("Меньшая картина");
  expect(message.text).toContain("17 500");
});
