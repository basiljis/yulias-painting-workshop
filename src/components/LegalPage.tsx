import type { ReactNode } from "react";

import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { breadcrumbJsonLd, pageHead, siteName } from "@/lib/seo";

export function LegalPage({ kicker, title, children }: { kicker: string; title: string; children: ReactNode }) {
  return (
    <div id="top" className="min-h-screen bg-background text-foreground">
      <SiteHeader />
      <main className="page-shell legal-page">
        <p className="section-kicker">{kicker}</p>
        <h1>{title}</h1>
        <div className="legal-content">{children}</div>
      </main>
      <SiteFooter />
    </div>
  );
}

export function legalHead(title: string, description: string, path: string, extraJsonLd: Record<string, unknown>[] = [], image?: { path: string; alt: string }) {
  return pageHead({ title: `${title} — ${siteName}`, description, path, jsonLd: [breadcrumbJsonLd(title, path), ...extraJsonLd], ...(image ? { image } : {}) });
}
