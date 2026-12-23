import { useEffect } from "react";

import { isAnalyticsEvent, messengerChannel, trackEvent } from "@/lib/analytics";
import { GoogleAnalytics } from "@/components/GoogleAnalytics";

/** Один обработчик на весь сайт: звонки, мессенджеры и кнопки с отметкой data-track. */
export function AnalyticsEvents() {
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const target = event.target instanceof Element ? event.target.closest<HTMLElement>("a, button") : null;
      if (!target) return;
      const place = target.closest<HTMLElement>("[data-track-place]")?.dataset["trackPlace"]
        ?? (target.closest("footer") ? "footer" : target.closest("header") ? "header" : "page");
      const href = target.getAttribute("href") ?? "";
      if (href.startsWith("tel:")) void trackEvent("phone_click", { place });
      const channel = messengerChannel(href);
      if (channel) void trackEvent("messenger_click", { channel, place });
      const name = target.dataset["track"];
      if (isAnalyticsEvent(name)) void trackEvent(name, { place, service: target.dataset["trackService"] });
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);
  return <GoogleAnalytics />;
}
