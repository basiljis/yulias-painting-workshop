import { Link, Navigate, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuthUser } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/auth")({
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

  if (user) return <Navigate to="/account" replace />;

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
        const { data, error: failure } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: `${window.location.origin}/auth`, data: { full_name: name.trim() } },
        });
        if (failure) {
          setError("Не удалось зарегистрироваться. Проверьте почту и пароль или попробуйте позже.");
          return;
        }
        if (data.session) void navigate({ to: "/account" });
        else setNotice("Мы отправили письмо со ссылкой. Откройте её, чтобы подтвердить почту и войти.");
      } else {
        const { error: failure } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (failure) setError("Не удалось отправить письмо. Попробуйте позже.");
        else setNotice("Если такая почта зарегистрирована, на неё отправлена ссылка для нового пароля.");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-5 py-12 text-foreground">
      <div className="w-full max-w-md border border-border bg-card p-8 shadow-gallery md:p-10">
        <Link to="/" className="section-kicker">← Мастерская Юлии Просецкой</Link>
        <h1 className="mt-5 font-display text-4xl">{titles[mode]}</h1>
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
        <div className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm">
          {mode !== "signin" ? <Button variant="link" className="h-auto p-0" onClick={() => switchMode("signin")}>У меня есть аккаунт</Button> : null}
          {mode !== "signup" ? <Button variant="link" className="h-auto p-0" onClick={() => switchMode("signup")}>Зарегистрироваться</Button> : null}
          {mode === "signin" ? <Button variant="link" className="h-auto p-0" onClick={() => switchMode("forgot")}>Забыли пароль?</Button> : null}
        </div>
        <p className="mt-8 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-foreground">
          <Link to="/privacy" className="underline underline-offset-4">Политика конфиденциальности</Link>
          <Link to="/cookies" className="underline underline-offset-4">Настройки cookies</Link>
        </p>
      </div>
    </div>
  );
}
