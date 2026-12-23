import { canTrack } from "@/lib/consent";

/** Счётчик Яндекс Метрики; цели создаются в Метрике как «JavaScript-событие» с этими же именами. */
export const metrikaCounterId = 115239540;
/** Публичный идентификатор: запасное значение также используется при сборке на Timeweb. */
export const ga4MeasurementId = import.meta.env["VITE_LOVABLE_CONNECTOR_GOOGLE_ANALYTICS_API_KEY"] || "G-3E7MN40Q0F";

export const analyticsEvents = [
  "cta_click", "service_select", "form_start", "form_step_complete",
  "lead_submit", "phone_click", "messenger_click", "certificate_click",
] as const;
export type AnalyticsEvent = (typeof analyticsEvents)[number];
export type AnalyticsParams = Record<string, string | number>;

export function isAnalyticsEvent(value: string | undefined): value is AnalyticsEvent {
  return (analyticsEvents as readonly string[]).includes(value ?? "");
}

/** Страницы с личными данными: события оттуда не отправляются вовсе. */
export const privateAnalyticsPage = /^\/(auth|reset-password|account|admin|pay)(\/|$)/;

const allowedParams = ["place", "service", "step", "channel"];
// Почта, длинные цифры (телефон, номер заявки) и адреса со ссылками в аналитику не попадают.
const personal = /@|\d{5,}|https?:|[?&=]/;

/** Оставляет только разрешённые неперсональные параметры события. */
export function cleanEventParams(params: Record<string, unknown> = {}): AnalyticsParams {
  const clean: AnalyticsParams = {};
  for (const key of allowedParams) {
    const value = params[key];
    if (typeof value === "number" && Number.isInteger(value) && value >= 0 && value < 100) clean[key] = value;
    if (typeof value === "string") {
      const text = value.trim().slice(0, 80);
      if (text && !personal.test(text)) clean[key] = text;
    }
  }
  return clean;
}

/** Определяет мессенджер или соцсеть по ссылке; сама ссылка в событие не передаётся. */
export function messengerChannel(href: string): "telegram" | "whatsapp" | "instagram" | null {
  if (/^https?:\/\/(t\.me|telegram\.me)\//i.test(href)) return "telegram";
  if (/^https?:\/\/(wa\.me|api\.whatsapp\.com|chat\.whatsapp\.com)\//i.test(href)) return "whatsapp";
  if (/^https?:\/\/(www\.)?instagram\.com\//i.test(href)) return "instagram";
  return null;
}

type AnalyticsWindow = Window & {
  ym?: (id: number, method: string, goal: string, params?: AnalyticsParams) => void;
  gtag?: (...args: unknown[]) => void;
};

/** Отправляет событие в Метрику и GA4 только после согласия на аналитику и только с открытых страниц. */
export async function trackEvent(name: AnalyticsEvent, params: Record<string, unknown> = {}) {
  if (typeof window === "undefined") return;
  if (privateAnalyticsPage.test(window.location.pathname)) return;
  try {
    if (!(await canTrack("analytics"))) return;
    const clean = cleanEventParams(params);
    const target = window as AnalyticsWindow;
    target.ym?.(metrikaCounterId, "reachGoal", name, clean);
    if (ga4MeasurementId && !window.location.search) target.gtag?.("event", name, { ...clean, send_to: ga4MeasurementId });
  } catch {
    // Аналитика никогда не должна мешать работе страницы.
  }
}
