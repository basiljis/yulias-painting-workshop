import { ga4MeasurementId, privateAnalyticsPage } from "@/lib/analytics";
import { type Choice } from "@/lib/consent";

type GoogleWindow = Window & {
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
  workshopGoogleInitialized?: boolean;
};

/** Не включаем Google на страницах кабинетов и в адресах с параметрами. */
export function googleAnalyticsAllowed(choice: Choice | null, pathname: string, search = "") {
  return choice === "granted" && !privateAnalyticsPage.test(pathname) && !search;
}

export function disableGoogleAnalytics(disabled: boolean) {
  (window as unknown as Record<string, unknown>)[`ga-disable-${ga4MeasurementId}`] = disabled;
}

/** Consent Mode уже восстановлен первым скриптом head; здесь только запуск после согласия. */
export function initializeGoogleAnalytics() {
  const target = window as GoogleWindow;
  if (target.workshopGoogleInitialized) return;
  target.workshopGoogleInitialized = true;
  target.dataLayer ??= [];
  target.gtag ??= function () { target.dataLayer!.push(arguments); };
  target.gtag("set", "developer_id.dZjgwMW", true);
  target.gtag("js", new Date());
  target.gtag("config", ga4MeasurementId, {
    page_location: `${window.location.origin}${window.location.pathname}`,
    page_referrer: document.referrer.split("?")[0]?.split("#")[0] ?? "",
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
  });
  const script = document.createElement("script");
  script.id = "workshop-google-analytics";
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ga4MeasurementId)}`;
  document.head.appendChild(script);
}