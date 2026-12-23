import { useRouter, useRouterState } from "@tanstack/react-router";
import { useEffect } from "react";

import { disableGoogleAnalytics, googleAnalyticsAllowed, initializeGoogleAnalytics } from "@/lib/google-analytics";

/** Первый просмотр — config, последующие — enhanced measurement GA4, без дубликатов. */
export function GoogleAnalytics() {
  const router = useRouter();
  const href = useRouterState({ select: (state) => state.location.href });
  useEffect(() => {
    const sync = () => {
      const enabled = googleAnalyticsAllowed(window.location.pathname, window.location.search);
      disableGoogleAnalytics(!enabled);
      if (enabled) initializeGoogleAnalytics();
    };
    sync();
    const stopNavigate = router.subscribe("onBeforeNavigate", ({ toLocation }) => {
      disableGoogleAnalytics(!googleAnalyticsAllowed(toLocation.pathname, toLocation.searchStr));
    });
    // Выключаем до смены адреса по ссылке, а не после загрузки закрытой страницы.
    const beforeClick = (event: MouseEvent) => {
      const anchor = event.target instanceof Element ? event.target.closest("a[href]") : null;
      const address = anchor?.getAttribute("href");
      if (!address) return;
      const url = new URL(address, window.location.href);
      if (url.origin === window.location.origin && !googleAnalyticsAllowed(url.pathname, url.search)) disableGoogleAnalytics(true);
    };
    document.addEventListener("click", beforeClick, true);
    return () => {
      stopNavigate();
      document.removeEventListener("click", beforeClick, true);
    };
  }, [router, href]);
  return null;
}