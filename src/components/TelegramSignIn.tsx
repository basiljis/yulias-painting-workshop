import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState } from "react";
import { Send } from "lucide-react";

import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { finishTelegramLogin, startTelegramLink, startTelegramLogin } from "@/lib/telegram-auth.functions";

type Flow = { id: string; secret: string; url: string };

/**
 * Вход или привязка через бота: сайт выдаёт ссылку на бота, человек подтверждает в Telegram,
 * а страница сама замечает подтверждение.
 */
export function TelegramSignIn({ mode, label, onDone }: { mode: "login" | "link"; label: string; onDone: () => void }) {
  const startLogin = useServerFn(startTelegramLogin);
  const startLink = useServerFn(startTelegramLink);
  const finish = useServerFn(finishTelegramLogin);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;
  const [flow, setFlow] = useState<Flow | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  useEffect(() => {
    if (!flow) return;
    let stopped = false;
    let checking = false;
    const timer = setInterval(() => {
      if (checking || stopped) return;
      checking = true;
      void (async () => {
        try {
          const result = await finish({ data: { id: flow.id, secret: flow.secret } });
          if (stopped || result.status === "pending") return;
          stopped = true;
          clearInterval(timer);
          if (result.status === "ready") {
            const { error } = await supabase.auth.verifyOtp({ token_hash: result.tokenHash, type: "magiclink" });
            if (error) { setProblem("Не удалось войти. Попробуйте ещё раз."); setFlow(null); return; }
            onDoneRef.current();
          } else if (result.status === "linked") {
            setFlow(null);
            onDoneRef.current();
          } else {
            setProblem(result.status === "taken" ? "Этот Telegram уже привязан к другому кабинету."
              : result.status === "expired" ? "Ссылка устарела. Нажмите кнопку ещё раз."
              : "Не удалось войти через Telegram. Попробуйте ещё раз.");
            setFlow(null);
          }
        } catch {
          // Сеть моргнула — следующий опрос повторит попытку.
        } finally {
          checking = false;
        }
      })();
    }, 2500);
    return () => { stopped = true; clearInterval(timer); };
  }, [flow, finish]);

  async function begin() {
    setProblem("");
    setBusy(true);
    try {
      const result = mode === "login" ? await startLogin() : await startLink();
      if (result.ok) setFlow({ id: result.id, secret: result.secret, url: result.url });
      else setProblem(result.message);
    } catch {
      setProblem("Не удалось связаться с Telegram. Попробуйте позже.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-3">
      {flow ? (
        <>
          <Button asChild size="lg">
            <a href={flow.url} target="_blank" rel="noreferrer"><Send aria-hidden="true" />Открыть Telegram</a>
          </Button>
          <p role="status" className="text-sm text-muted-foreground">
            Нажмите «Запустить» в боте и подтвердите — эта страница обновится сама. Ссылка действует 10 минут.
          </p>
          <Button type="button" variant="link" className="h-auto justify-self-start p-0" onClick={() => setFlow(null)}>Отмена</Button>
        </>
      ) : (
        <Button type="button" variant="outline" size="lg" disabled={busy} onClick={() => void begin()}>
          <Send aria-hidden="true" />{busy ? "Подождите…" : label}
        </Button>
      )}
      {problem ? <p role="alert" className="text-sm text-destructive">{problem}</p> : null}
    </div>
  );
}
