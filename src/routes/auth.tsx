import { Link, Navigate, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent } from "react";

import { TelegramSignIn } from "@/components/TelegramSignIn";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuthUser } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { registerAccount, requestPasswordReset } from "@/lib/auth-email.functions";
import { getTelegramEnabled } from "@/lib/telegram-auth.functions";

export const Route = createFileRoute("/auth")({
  staticData: { sitemap: false },
  // Ссылка из письма о регистрации приносит одноразовый код подтверждения почты.
  validateSearch: (search: Record<string, unknown>): { token_hash?: string } => {
    const token = search["token_hash"];
    return typeof token === "string" && token ? { token_hash: token } : {};
  },
  head: () => ({
    meta: [
      { title: "Вход в кабинет — Мастерская Юлии Просецкой" },
      { name: "description", content: "Войдите или зарегистрируйтесь, чтобы видеть свои заявки на мастер-классы." },
      { property: "og:title", content: "Вход в кабинет — Мастерская Юлии Просецкой" },
      { property: "og:description", content: "Личный кабинет участника мастер-классов Юлии Просецкой." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AuthPage,
});

type Mode = "signin" | "signup" | "forgot";

const titles: Record<Mode, string> = {
  signin: "Вход в кабинет",
  signup: "Регистрация",
  forgot: "Восстановление пароля",
};

function AuthPage() {
  const user = useAuthUser();
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const { token_hash: confirmationToken } = Route.useSearch();
  const register = useServerFn(registerAccount);
  const resetPassword = useServerFn(requestPasswordReset);
  const loadTelegram = useServerFn(getTelegramEnabled);
  const telegram = useQuery({ queryKey: ["telegram-enabled"], queryFn: () => loadTelegram(), staleTime: 300_000 });

  if (user) return <Navigate to="/account" replace />;

  // Почта подтверждается по нажатию, а не при открытии: почтовые сервисы заранее открывают ссылки.
  async function confirmEmail() {
    if (!confirmationToken) return;
    setError("");
    setBusy(true);
    const { error: failure } = await supabase.auth.verifyOtp({ token_hash: confirmationToken, type: "email" });
    setBusy(false);
    if (failure) {
      setError("Ссылка устарела или уже использована. Войдите с паролем или зарегистрируйтесь заново.");
      return;
    }
    void navigate({ to: "/account" });
  }

  function switchMode(next: Mode) {
    setMode(next);
    setError("");
    setNotice("");
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setNotice("");
    setBusy(true);
    try {
      if (mode === "signin") {
        const { error: failure } = await supabase.auth.signInWithPassword({ email, password });
        if (failure) {
          setError(failure.message.includes("not confirmed")
            ? "Почта ещё не подтверждена. Откройте ссылку из письма."
            : "Неверная почта или пароль.");
          return;
        }
        void navigate({ to: "/account" });
      } else if (mode === "signup") {
        if (password.length < 8) {
          setError("Пароль должен быть не короче 8 символов.");
          return;
        }
        const result = await register({ data: { name, email, password } });
        if (result.ok) setNotice("Мы отправили письмо со ссылкой. Откройте её, чтобы подтвердить почту и войти.");
        else setError(result.message);
      } else {
        const result = await resetPassword({ data: { email } });
        if (result.ok) setNotice("Если такая почта зарегистрирована, на неё отправлена ссылка для нового пароля.");
        else setError(result.message);
      }
    } catch (failure) {
      setError(failure instanceof Error && failure.message ? failure.message : "Не удалось отправить письмо. Попробуйте позже.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-5 py-12 text-foreground">
      <div className="w-full max-w-md border border-border bg-card p-8 shadow-gallery md:p-10">
        <Link to="/" className="section-kicker">← Мастерская Юлии Просецкой</Link>
        <h1 className="mt-5 font-display text-4xl">{confirmationToken ? "Подтверждение почты" : titles[mode]}</h1>
        {confirmationToken ? (
          <div className="mt-8 grid gap-5">
            <p className="text-sm text-muted-foreground">Нажмите кнопку, чтобы подтвердить почту и войти в личный кабинет.</p>
            {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
            <Button size="lg" disabled={busy} onClick={() => void confirmEmail()}>{busy ? "Подождите…" : "Подтвердить и войти"}</Button>
            <Link to="/auth" className="text-sm text-primary underline underline-offset-4">Перейти ко входу</Link>
          </div>
        ) : (<>
        <form className="mt-8 grid gap-5" onSubmit={(event) => void submit(event)}>
          {mode === "signup" ? (
            <div className="grid gap-2">
              <Label htmlFor="auth-name">Имя</Label>
              <Input id="auth-name" value={name} maxLength={120} autoComplete="name" required
                onChange={(event) => setName(event.target.value)} />
            </div>
          ) : null}
          <div className="grid gap-2">
            <Label htmlFor="auth-email">Почта</Label>
            <Input id="auth-email" type="email" value={email} autoComplete="email" required
              onChange={(event) => setEmail(event.target.value)} />
          </div>
          {mode !== "forgot" ? (
            <div className="grid gap-2">
              <Label htmlFor="auth-password">Пароль</Label>
              <Input id="auth-password" type="password" value={password} required
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
                onChange={(event) => setPassword(event.target.value)} />
            </div>
          ) : null}
          {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
          {notice ? <p role="status" className="text-sm text-foreground">{notice}</p> : null}
          <Button type="submit" size="lg" disabled={busy}>
            {busy ? "Подождите…" : mode === "signin" ? "Войти" : mode === "signup" ? "Зарегистрироваться" : "Отправить ссылку"}
          </Button>
        </form>
        {telegram.data?.enabled && mode !== "forgot" ? (
          <div className="mt-6 grid gap-4">
            <p className="auth-divider"><span>или</span></p>
            <TelegramSignIn mode="login" label={mode === "signup" ? "Зарегистрироваться через Telegram" : "Войти через Telegram"}
              onDone={() => void navigate({ to: "/account" })} />
          </div>
        ) : null}
        <div className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm">
          {mode !== "signin" ? <Button variant="link" className="h-auto p-0" onClick={() => switchMode("signin")}>У меня есть аккаунт</Button> : null}
          {mode !== "signup" ? <Button variant="link" className="h-auto p-0" onClick={() => switchMode("signup")}>Зарегистрироваться</Button> : null}
          {mode === "signin" ? <Button variant="link" className="h-auto p-0" onClick={() => switchMode("forgot")}>Забыли пароль?</Button> : null}
        </div>
        </>)}
        <p className="mt-8 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-foreground">
          <Link to="/privacy" className="underline underline-offset-4">Политика конфиденциальности</Link>
          <Link to="/cookies" className="underline underline-offset-4">Настройки cookies</Link>
        </p>
      </div>
    </div>
  );
}
