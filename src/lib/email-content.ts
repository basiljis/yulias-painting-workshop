import { formatEmailDate, formatRub, renderEmail } from "@/lib/email-templates";
import { paintingSizeLabel } from "@/lib/workshop-pricing";
import { siteOrigin } from "@/lib/site-url";
import type { PaymentPlan } from "@/lib/payment-plan";

type Mail = { subject: string; html: string; text: string };

function mail(subject: string, content: Parameters<typeof renderEmail>[0]): Mail {
  return { subject, ...renderEmail(content) };
}

export type RequestFacts = {
  id: string;
  name: string;
  title: string;
  date: string | null;
  secondDate?: string | null;
  participantCount: number | null;
  priceRub: number | null;
  sessionDays?: number | null;
  paintingSize?: string | null;
};

function requestRows(request: RequestFacts): [string, string][] {
  return [
    ["Мастер-класс", request.title],
    ["Дата", request.date ? formatEmailDate(request.date) : "Согласуем с Юлией"],
    ...(request.secondDate ? [["Второй день", formatEmailDate(request.secondDate)] as [string, string]] : []),
    ...(request.sessionDays ? [["Длительность", `${request.sessionDays} ${request.sessionDays === 1 ? "день" : "дня"}, примерно по 3,5 часа с кофе и перекусом`] as [string, string]] : []),
    ...(request.paintingSize ? [["Картина", paintingSizeLabel(request.paintingSize)] as [string, string]] : []),
    ["Участников", request.participantCount ? String(request.participantCount) : ""],
    ["Стоимость", request.priceRub ? formatRub(request.priceRub) : ""],
  ];
}

function payButton(siteUrl: string, requestId: string, plan: PaymentPlan | null) {
  if (!plan?.due || plan.waitingFor) return {};
  const label = plan.due.kind === "prepayment" ? "Внести предоплату" : "Оплатить остаток";
  return { button: { label, url: `${siteUrl}/pay/${requestId}` } };
}

/** Уведомление Юлии: новая заявка или сообщение с сайта. */
export function ownerNoticeEmail(input: { subject: string; kicker: string; title: string; intro: string; rows: [string, string][]; siteUrl: string }) {
  return mail(input.subject, {
    preheader: input.intro,
    kicker: input.kicker,
    title: input.title,
    paragraphs: [input.intro],
    rows: input.rows,
    button: { label: "Открыть панель", url: `${input.siteUrl}/admin` },
    siteUrl: input.siteUrl,
  });
}

export function requestReceivedEmail(request: RequestFacts, plan: PaymentPlan | null, siteUrl: string) {
  const payNow = Boolean(plan?.due && !plan.waitingFor);
  return mail("Ваша заявка на мастер-класс получена", {
    preheader: "Юлия свяжется с вами, чтобы обсудить замысел и детали.",
    kicker: "Заявка получена",
    title: `${request.name}, спасибо за заявку`,
    paragraphs: [
      "Я получила вашу заявку и скоро свяжусь с вами, чтобы обсудить замысел, эскиз и удобное время.",
      payNow && plan?.due
        ? `Чтобы закрепить запись, внесите предоплату — ${formatRub(plan.due.amountRub)}.`
        : "Оплата станет доступна после того, как я подтвержу запись.",
    ],
    rows: requestRows(request),
    ...payButton(siteUrl, request.id, plan),
    note: `Отправляя заявку, вы приняли правила посещения: ${siteOrigin()}/rules. Внесённая предоплата при отмене не возвращается.`,
    siteUrl,
  });
}

export function requestStatusEmail(status: string, request: RequestFacts, plan: PaymentPlan | null, siteUrl: string): Mail | null {
  if (status === "confirmed") {
    return mail("Запись на мастер-класс подтверждена", {
      preheader: "Жду вас в мастерской.",
      kicker: "Запись подтверждена",
      title: "Жду вас в мастерской",
      paragraphs: [
        `${request.name}, ваша запись подтверждена.`,
        plan?.due && !plan.waitingFor
          ? `К оплате сейчас: ${formatRub(plan.due.amountRub)} (${plan.due.kind === "prepayment" ? "предоплата" : "остаток"}).`
          : "Все детали встречи я сообщу отдельно.",
      ],
      rows: requestRows(request),
      ...payButton(siteUrl, request.id, plan),
      note: "Оплатить можно онлайн, по счёту или переводом по реквизитам. Внесённая предоплата при отмене не возвращается.",
      siteUrl,
    });
  }
  if (status === "cancelled") {
    return mail("Запись на мастер-класс отменена", {
      preheader: "Запись отменена. Буду рада видеть вас в другой раз.",
      kicker: "Запись отменена",
      title: "Запись отменена",
      paragraphs: [
        `${request.name}, запись на мастер-класс отменена.`,
        "Если это произошло по ошибке или вы хотите выбрать другую дату — напишите мне, и мы всё решим.",
      ],
      rows: requestRows(request),
      button: { label: "Выбрать другую дату", url: `${siteUrl}/#request` },
      note: "По правилам посещения внесённая предоплата при отмене не возвращается.",
      siteUrl,
    });
  }
  if (status === "done") {
    return mail("Спасибо за встречу в мастерской", {
      preheader: "Спасибо, что создали картину вместе со мной.",
      kicker: "Мастер-класс состоялся",
      title: "Спасибо за встречу",
      paragraphs: [
        `${request.name}, спасибо, что создали картину вместе со мной. Надеюсь, она будет радовать вас каждый день.`,
        "Буду рада видеть вас снова — с новым замыслом, с близкими или на групповой встрече.",
      ],
      button: { label: "Новый мастер-класс", url: `${siteUrl}/#workshop-details` },
      siteUrl,
    });
  }
  return null;
}

export function paymentReceivedEmail(input: { request: RequestFacts; amountRub: number; kind: string; plan: PaymentPlan; siteUrl: string }) {
  const { request, plan, siteUrl } = input;
  const paidInFull = plan.remainingRub === 0;
  return mail(`Оплата получена: ${formatRub(input.amountRub)}`, {
    preheader: paidInFull ? "Мастер-класс оплачен полностью." : `Осталось оплатить ${formatRub(plan.remainingRub)}.`,
    kicker: "Оплата получена",
    title: paidInFull ? "Мастер-класс оплачен полностью" : "Спасибо, оплата получена",
    paragraphs: [
      `${request.name}, я получила ${input.kind === "prepayment" ? "предоплату" : "оплату"} — ${formatRub(input.amountRub)}.`,
      paidInFull ? "Больше ничего оплачивать не нужно." : `Осталось оплатить ${formatRub(plan.remainingRub)} — это можно сделать позже.`,
    ],
    rows: [
      ["Мастер-класс", request.title],
      ["Получено", formatRub(input.amountRub)],
      ["Оплачено всего", `${formatRub(plan.paidRub)} из ${formatRub(plan.totalRub)}`],
      ["Осталось", paidInFull ? "" : formatRub(plan.remainingRub)],
    ],
    ...(paidInFull ? {} : { button: { label: "Страница оплаты", url: `${siteUrl}/pay/${request.id}` } }),
    note: "Внесённая предоплата при отмене не возвращается.",
    siteUrl,
  });
}

export function signupConfirmationEmail(link: string, siteUrl: string) {
  return mail("Подтвердите почту — Мастерская Юлии Просецкой", {
    preheader: "Одна кнопка — и личный кабинет готов.",
    kicker: "Регистрация",
    title: "Подтвердите вашу почту",
    paragraphs: ["Вы зарегистрировались в личном кабинете мастерской. Подтвердите почту, чтобы войти и видеть свои заявки и оплату."],
    button: { label: "Подтвердить почту", url: link },
    note: "Ссылка действует ограниченное время. Если вы не регистрировались, просто не отвечайте на это письмо.",
    siteUrl,
  });
}

export function passwordResetEmail(link: string, siteUrl: string) {
  return mail("Новый пароль — Мастерская Юлии Просецкой", {
    preheader: "Ссылка для нового пароля от личного кабинета.",
    kicker: "Восстановление пароля",
    title: "Задайте новый пароль",
    paragraphs: ["Вы попросили восстановить доступ к личному кабинету мастерской. Нажмите кнопку и придумайте новый пароль."],
    button: { label: "Задать новый пароль", url: link },
    note: "Ссылка действует ограниченное время и только один раз. Если вы не запрашивали новый пароль, ничего делать не нужно — прежний пароль продолжит работать.",
    siteUrl,
  });
}

export function alreadyRegisteredEmail(siteUrl: string) {
  return mail("У вас уже есть личный кабинет", {
    preheader: "Войдите или задайте новый пароль.",
    kicker: "Регистрация",
    title: "Вы уже зарегистрированы",
    paragraphs: ["С этой почтой уже создан личный кабинет мастерской. Войдите в него, а если пароль не вспоминается — выберите «Забыли пароль?» на странице входа."],
    button: { label: "Войти в кабинет", url: `${siteUrl}/auth` },
    note: "Если вы не пытались зарегистрироваться, ничего делать не нужно.",
    siteUrl,
  });
}

/** Письмо человеку, которого администратор добавил вручную. */
export function accountCreatedEmail(name: string, link: string, siteUrl: string) {
  return mail("Для вас создан личный кабинет — Мастерская Юлии Просецкой", {
    preheader: "Задайте пароль, чтобы войти в кабинет.",
    kicker: "Личный кабинет",
    title: `${name}, ваш кабинет готов`,
    paragraphs: ["Юлия создала для вас личный кабинет мастерской. В нём видны ваши записи на мастер-классы и оплата. Нажмите кнопку и придумайте пароль для входа."],
    button: { label: "Задать пароль", url: link },
    note: "Ссылка действует ограниченное время и только один раз. Если она устарела, выберите «Забыли пароль?» на странице входа.",
    siteUrl,
  });
}
