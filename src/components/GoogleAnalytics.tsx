import { useRouter, useRouterState } from "@tanstack/react-router";
import { useEffect } from "react";

import { onConsentChange, readChoice } from "@/lib/consent";
import { disableGoogleAnalytics, googleAnalyticsAllowed, initializeGoogleAnalytics } from "@/lib/google-analytics";

/** Первый просмотр — config, последующие — enhanced measurement GA4, без дубликатов. */
export function GoogleAnalytics() {
  const router = useRouter();
  const href = useRouterState({ select: (state) => state.location.href });
  useEffect(() => {
    const sync = () => {
      const enabled = googleAnalyticsAllowed(readChoice("analytics"), window.location.pathname, window.location.search);
      disableGoogleAnalytics(!enabled);
      if (enabled) initializeGoogleAnalytics();
    };
    sync();
    const stopConsent = onConsentChange(sync);
    const stopNavigate = router.subscribe("onBeforeNavigate", ({ toLocation }) => {
      disableGoogleAnalytics(!googleAnalyticsAllowed(readChoice("analytics"), toLocation.pathname, toLocation.searchStr));
    });
    // Выключаем до смены адреса по ссылке, а не после загрузки закрытой страницы.
    const beforeClick = (event: MouseEvent) => {
      const anchor = event.target instanceof Element ? event.target.closest("a[href]") : null;
      const address = anchor?.getAttribute("href");
      if (!address) return;
      const url = new URL(address, window.location.href);
      if (url.origin === window.location.origin && !googleAnalyticsAllowed(readChoice("analytics"), url.pathname, url.search)) disableGoogleAnalytics(true);
    };
    document.addEventListener("click", beforeClick, true);
    return () => {
      stopConsent();
      stopNavigate();
      document.removeEventListener("click", beforeClick, true);
    };
  }, [router, href]);
  return null;
}