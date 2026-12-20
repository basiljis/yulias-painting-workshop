import { useRouterState } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef } from "react";

import { deviceForWidth, isCountedPath, isPreviewHost } from "@/lib/page-view-schema";
import { recordPageView } from "@/lib/page-views.functions";

function externalReferrer() {
  try {
    const host = new URL(document.referrer).hostname.toLowerCase();
    return host === window.location.hostname || !/^[a-z0-9.-]{1,100}$/.test(host) ? "" : host;
  } catch {
    return "";
  }
}

/** Считает просмотры открытых страниц для статистики в панели администратора. */
export function PageViewTracker() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const record = useServerFn(recordPageView);
  // Номер визита живёт только в открытой вкладке и нигде не сохраняется.
  const visit = useRef<string | null>(null);
  const lastPath = useRef<string | null>(null);

  useEffect(() => {
    if (lastPath.current === pathname) return;
    lastPath.current = pathname;
    if (!isCountedPath(pathname) || isPreviewHost(window.location.hostname) || pathname.length > 200) return;
    const first = visit.current === null;
    const visitId = visit.current ?? crypto.randomUUID();
    visit.current = visitId;
    record({ data: { path: pathname, referrerHost: first ? externalReferrer() : "", device: deviceForWidth(window.innerWidth), visitId } })
      .catch(() => undefined);
  }, [pathname, record]);

  return null;
}
