import { z } from "zod";

export const pageViewSchema = z.object({
  path: z.string().min(1).max(200).regex(/^\/[^\s?#]*$/),
  referrerHost: z.string().max(100).regex(/^[a-z0-9.-]*$/),
  device: z.enum(["desktop", "tablet", "mobile"]),
  visitId: z.string().uuid(),
});

const privatePaths = ["/admin", "/account", "/auth", "/reset-password"];

/** В статистику попадают только открытые страницы сайта, без кабинетов и входа. */
export function isCountedPath(path: string) {
  return !privatePaths.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
}

/** Адреса предпросмотра в редакторе: их посещения в статистику не идут. */
export function isPreviewHost(hostname: string) {
  const host = hostname.toLowerCase();
  if (/\.lovableproject(-dev)?\.com$/.test(host)) return true;
  if (!/\.(lovable\.app|gpt-eng\.com|gptengineer\.run)$/.test(host)) return false;
  const label = host.split(".")[0] ?? "";
  return /^(?:id-preview|preview)(?:-[a-z0-9]+)?--.+$/.test(label)
    || /^live--[0-9a-f-]{36}(?:-thr[_-][a-z0-9]+)?$/.test(label)
    || /^project--.+-dev$/.test(label);
}

export function isBotUserAgent(userAgent: string) {
  return userAgent === "" || /bot|crawl|spider|slurp|headless|preview|monitor|curl|wget|python|lighthouse/i.test(userAgent);
}

export function deviceForWidth(width: number) {
  return width < 768 ? "mobile" as const : width < 1100 ? "tablet" as const : "desktop" as const;
}

const statRow = z.object({ name: z.string(), views: z.number() });
export const siteStatsSchema = z.object({
  views: z.number(),
  visits: z.number(),
  days: z.array(z.object({ day: z.string(), views: z.number(), visits: z.number() })),
  pages: z.array(statRow),
  referrers: z.array(statRow),
  devices: z.array(statRow),
});
export type SiteStats = z.infer<typeof siteStatsSchema>;
