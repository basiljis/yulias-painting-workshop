import * as Dialog from "@radix-ui/react-dialog";
import { Link, useRouterState } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { needsAnswer, onConsentChange, readChoice, saveChoices, type Purpose } from "@/lib/consent";

const purposes: Purpose[] = ["analytics"];
const policyPath = "/privacy";
const countingText = "Мы считаем посещения, не идентифицируя вас.";

/** One switch per purpose; used in the banner, on the cookies page and in the account. */
export function CookieSettingsForm({ onSaved, compact = false }: { onSaved?: () => void; compact?: boolean }) {
  const [analytics, setAnalytics] = useState(false);
  const [privacySignal, setPrivacySignal] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const sync = () => setAnalytics(readChoice("analytics") === "granted");
    sync();
    setPrivacySignal((navigator as unknown as { globalPrivacyControl?: boolean }).globalPrivacyControl === true);
    return onConsentChange(sync);
  }, []);

  return (
    <div className={`grid ${compact ? "gap-3 text-xs" : "gap-5 text-sm"}`}>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-4">
        <div className="min-w-0">
          <p className="font-medium">Необходимые</p>
          <p className="mt-1 text-muted-foreground">Нужны для работы сайта и входа в кабинет. Всегда включены.</p>
        </div>
        <span className="shrink-0 text-xs uppercase tracking-wider text-muted-foreground">Всегда</span>
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-4">
        <div className="min-w-0">
          <p className="font-medium" id="cookie-analytics-label">Аналитика, предоставляется сайтом</p>
          <p className="mt-1 text-muted-foreground">{countingText} Если включить, мы также измеряем клики.</p>
        </div>
        <Switch className="shrink-0" aria-labelledby="cookie-analytics-label" checked={analytics && !privacySignal}
          disabled={privacySignal} onCheckedChange={(value) => { setAnalytics(value); setSaved(false); }} />
      </div>
      {privacySignal ? (
        <p className="text-muted-foreground">Ваш браузер отправляет сигнал приватности (Global Privacy Control), поэтому аналитика отключена.</p>
      ) : null}
      <div className="flex flex-wrap items-center gap-4">
        <Button variant="outline" disabled={privacySignal} onClick={() => {
          saveChoices({ analytics: analytics ? "granted" : "denied" });
          setSaved(true);
          onSaved?.();
        }}>Сохранить выбор</Button>
        {saved ? <span role="status">Выбор сохранён.</span> : null}
      </div>
    </div>
  );
}

function BannerBody({ settings, onSettings, onDone }: { settings: boolean; onSettings: () => void; onDone: () => void }) {
  if (settings) return <CookieSettingsForm compact onSaved={onDone} />;
  return (
    <>
      <p className="text-xs text-muted-foreground">
        {countingText} Если вы согласитесь, мы также измеряем клики. Это помогает нам улучшать сайт. Подробнее —
        в <Link to={policyPath} className="text-primary underline underline-offset-4">политике конфиденциальности</Link>.
      </p>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <Button variant="outline" onClick={() => { saveChoices({ analytics: "denied" }); onDone(); }}>Отклонить все</Button>
        <Button variant="outline" onClick={() => { saveChoices({ analytics: "granted" }); onDone(); }}>Принять все</Button>
      </div>
      <Button variant="link" className="mt-2 h-auto p-0 text-xs text-muted-foreground" onClick={onSettings}>Настройки cookies</Button>
    </>
  );
}

/** Asks every visitor once; blocks the page until they choose, except on the policy page itself. */
export function CookieBanner() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const [open, setOpen] = useState(false);
  const [settings, setSettings] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const onPolicy = pathname === policyPath;

  useEffect(() => {
    let alive = true;
    const check = () => void needsAnswer(purposes).then((needed) => {
      if (alive) setOpen(needed);
    });
    check();
    const stop = onConsentChange(check);
    return () => {
      alive = false;
      stop();
    };
  }, []);

  // On the policy page the panel must not cover the end of the text.
  useEffect(() => {
    if (!open || !onPolicy || !panel.current) return;
    document.body.style.paddingBottom = `${panel.current.offsetHeight}px`;
    return () => {
      document.body.style.paddingBottom = "";
    };
  }, [open, onPolicy, settings]);

  if (!open) return null;
  const body = <BannerBody settings={settings} onSettings={() => setSettings(true)} onDone={() => setOpen(false)} />;

  if (onPolicy) {
    return (
      <div ref={panel} role="region" aria-label="Выбор cookies"
        className="fixed inset-x-0 bottom-0 z-50 border-t border-border bg-card p-4 shadow-gallery sm:inset-x-auto sm:bottom-6 sm:right-6 sm:w-full sm:max-w-sm sm:border">
        <div className="mx-auto max-w-sm">
          <h2 className="font-display text-2xl">Cookies и аналитика</h2>
          <div className="mt-3">{body}</div>
        </div>
      </div>
    );
  }

  return (
    <Dialog.Root open modal>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-foreground/45" />
        <Dialog.Content
          className="fixed bottom-4 right-4 z-50 max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-sm overflow-y-auto border border-border bg-card p-4 text-foreground shadow-gallery sm:bottom-6 sm:right-6 sm:p-5"
          aria-describedby={undefined}
          onEscapeKeyDown={(event) => event.preventDefault()}
          onPointerDownOutside={(event) => event.preventDefault()}
          onInteractOutside={(event) => event.preventDefault()}
        >
          <Dialog.Title className="font-display text-2xl">Cookies и аналитика</Dialog.Title>
          <div className="mt-3">{body}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
