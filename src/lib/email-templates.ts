import { canonicalEmailUrl, defaultSiteOrigin } from "@/lib/site-url";

/**
 * Единое оформление писем мастерской. Цвета повторяют палитру сайта (src/styles.css);
 * почтовые программы не понимают переменные и oklch, поэтому здесь они записаны в hex.
 */
const colors = {
  page: "#faf6ee",
  card: "#fefbf5",
  text: "#271a12",
  muted: "#6d5c53",
  border: "#d4c8bc",
  primary: "#722832",
  onPrimary: "#fbf6ee",
} as const;

const serif = "'Cormorant Garamond', Georgia, 'Times New Roman', serif";
const sans = "Manrope, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif";

export const emailBrandName = "Мастерская Юлии Просецкой";

export type EmailContent = {
  /** Короткая строка, которую почта показывает рядом с темой. */
  preheader: string;
  kicker: string;
  title: string;
  paragraphs: string[];
  rows?: [label: string, value: string][];
  button?: { label: string; url: string };
  note?: string;
  siteUrl: string;
};

export function escapeHtml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function multiline(value: string) {
  return escapeHtml(value).replace(/\r?\n/g, "<br>");
}

export function formatRub(amount: number) {
  return `${amount.toLocaleString("ru-RU").replace(/\u00a0|\u202f/g, " ")} ₽`;
}

export function formatEmailDate(isoDate: string) {
  const date = new Date(`${isoDate.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return isoDate;
  return date.toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

/** Собирает письмо в оформлении сайта: HTML и текстовую копию для программ без HTML. */
export function renderEmail(input: EmailContent) {
  const content = { ...input, siteUrl: defaultSiteOrigin, ...(input.button ? { button: { ...input.button, url: canonicalEmailUrl(input.button.url) } } : {}) };
  const siteHost = content.siteUrl.replace(/^https?:\/\//, "");
  const rows = content.rows?.filter(([, value]) => value.trim() !== "") ?? [];
  const paragraphs = content.paragraphs
    .map((paragraph) => `<p style="margin:0 0 16px;font-family:${sans};font-size:15px;line-height:1.65;color:${colors.text};">${multiline(paragraph)}</p>`)
    .join("");
  const table = rows.length
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 24px;border-top:1px solid ${colors.border};">${rows
        .map(([label, value]) => `<tr><td style="padding:11px 16px 11px 0;border-bottom:1px solid ${colors.border};font-family:${sans};font-size:12px;letter-spacing:0.08em;text-transform:uppercase;color:${colors.muted};vertical-align:top;width:38%;">${escapeHtml(label)}</td><td style="padding:11px 0;border-bottom:1px solid ${colors.border};font-family:${sans};font-size:15px;line-height:1.5;color:${colors.text};vertical-align:top;">${multiline(value)}</td></tr>`)
        .join("")}</table>`
    : "";
  const button = content.button
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 24px;"><tr><td style="background-color:${colors.primary};border-radius:2px;"><a href="${escapeHtml(content.button.url)}" style="display:inline-block;padding:15px 30px;font-family:${sans};font-size:13px;font-weight:600;letter-spacing:0.12em;text-transform:uppercase;color:${colors.onPrimary};text-decoration:none;">${escapeHtml(content.button.label)}</a></td></tr></table><p style="margin:0 0 20px;font-family:${sans};font-size:12px;line-height:1.6;color:${colors.muted};">Если кнопка не открывается, скопируйте ссылку в браузер:<br><a href="${escapeHtml(content.button.url)}" style="color:${colors.primary};word-break:break-all;">${escapeHtml(content.button.url)}</a></p>`
    : "";
  const note = content.note
    ? `<p style="margin:8px 0 0;padding-top:18px;border-top:1px solid ${colors.border};font-family:${sans};font-size:13px;line-height:1.6;color:${colors.muted};">${multiline(content.note)}</p>`
    : "";

  const html = `<!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<title>${escapeHtml(content.title)}</title>
</head>
<body style="margin:0;padding:0;background-color:${colors.page};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:${colors.page};">${escapeHtml(content.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:${colors.page};">
<tr><td align="center" style="padding:32px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:580px;">
<tr><td align="center" style="padding:0 0 22px;">
<a href="${escapeHtml(content.siteUrl)}" style="text-decoration:none;">
<span style="display:block;font-family:${sans};font-size:11px;letter-spacing:0.28em;text-transform:uppercase;color:${colors.muted};">Мастерская</span>
<span style="display:block;margin-top:4px;font-family:${serif};font-size:28px;line-height:1.15;color:${colors.text};">Юлии Просецкой</span>
</a>
</td></tr>
<tr><td style="background-color:${colors.card};border:1px solid ${colors.border};border-top:3px solid ${colors.primary};padding:36px 32px 30px;">
<p style="margin:0 0 12px;font-family:${sans};font-size:11px;font-weight:600;letter-spacing:0.22em;text-transform:uppercase;color:${colors.primary};">${escapeHtml(content.kicker)}</p>
<h1 style="margin:0 0 22px;font-family:${serif};font-size:34px;font-weight:500;line-height:1.12;color:${colors.text};">${escapeHtml(content.title)}</h1>
${paragraphs}${table}${button}${note}
</td></tr>
<tr><td align="center" style="padding:22px 12px 0;font-family:${sans};font-size:12px;line-height:1.7;color:${colors.muted};">
Живопись и мастер-классы с художником Юлией Просецкой<br>
<a href="${defaultSiteOrigin}/rules" style="color:${colors.muted};">Правила посещения</a> &nbsp;·&nbsp; <a href="${defaultSiteOrigin}/privacy" style="color:${colors.muted};">Политика конфиденциальности</a> &nbsp;·&nbsp; <a href="${defaultSiteOrigin}/payment" style="color:${colors.muted};">Оплата и возврат</a><br>
<a href="${escapeHtml(content.siteUrl)}" style="color:${colors.muted};">${escapeHtml(siteHost)}</a> &nbsp;·&nbsp; <a href="mailto:info@prosetskaya.ru" style="color:${colors.muted};">info@prosetskaya.ru</a>
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;

  const text = [
    content.title,
    "",
    ...content.paragraphs,
    ...(rows.length ? ["", ...rows.map(([label, value]) => `${label}: ${value}`)] : []),
    ...(content.button ? ["", `${content.button.label}: ${content.button.url}`] : []),
    ...(content.note ? ["", content.note] : []),
    "",
    `Правила посещения: ${defaultSiteOrigin}/rules`,
    `Политика конфиденциальности: ${defaultSiteOrigin}/privacy`,
    `Оплата и возврат: ${defaultSiteOrigin}/payment`,
    `${emailBrandName} — ${siteHost}`,
  ].join("\n");

  return { html, text };
}
