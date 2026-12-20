import type { ReactNode } from "react";

import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";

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

export function legalHead(title: string, description: string) {
  const full = `${title} — Мастерская Юлии Просецкой`;
  return {
    meta: [
      { title: full },
      { name: "description", content: description },
      { property: "og:title", content: full },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  };
}
