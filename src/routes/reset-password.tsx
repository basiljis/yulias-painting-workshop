import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuthUser } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/reset-password")({
  staticData: { sitemap: false },
  // Ссылка из письма приносит одноразовый код; он используется только при сохранении нового пароля.
  validateSearch: (search: Record<string, unknown>): { token_hash?: string } => {
    const token = search["token_hash"];
    return typeof token === "string" && token ? { token_hash: token } : {};
  },
  head: () => ({
    meta: [
      { title: "Новый пароль — Мастерская Юлии Просецкой" },
      { name: "description", content: "Задайте новый пароль для личного кабинета." },
      { property: "og:title", content: "Новый пароль — Мастерская Юлии Просецкой" },
      { property: "og:description", content: "Задайте новый пароль для личного кабинета." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const user = useAuthUser();
  const navigate = useNavigate();
  const [fromLink, setFromLink] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const { token_hash: recoveryToken } = Route.useSearch();

  useEffect(() => {
    if (window.location.hash.includes("type=recovery")) setFromLink(true);
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (password.length < 8) {
      setError("Пароль должен быть не короче 8 символов.");
      return;
    }
    setBusy(true);
    if (recoveryToken && !user) {
      const { error: expired } = await supabase.auth.verifyOtp({ token_hash: recoveryToken, type: "recovery" });
      if (expired) {
        setBusy(false);
        setError("Ссылка устарела или уже использована. Запросите новое письмо на странице входа.");
        return;
      }
    }
    const { error: failure } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (failure) {
      setError("Не удалось сохранить пароль. Ссылка могла устареть — запросите новую.");
      return;
    }
    void navigate({ to: "/account" });
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-5 py-12 text-foreground">
      <div className="w-full max-w-md border border-border bg-card p-8 shadow-gallery md:p-10">
        <Link to="/" className="section-kicker">← Мастерская Юлии Просецкой</Link>
        <h1 className="mt-5 font-display text-4xl">Новый пароль</h1>
        {user || fromLink || recoveryToken ? (
          <form className="mt-8 grid gap-5" onSubmit={(event) => void submit(event)}>
            <div className="grid gap-2">
              <Label htmlFor="new-password">Новый пароль</Label>
              <Input id="new-password" type="password" value={password} autoComplete="new-password" required
                onChange={(event) => setPassword(event.target.value)} />
            </div>
            {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
            <Button type="submit" size="lg" disabled={busy}>{busy ? "Сохраняем…" : "Сохранить пароль"}</Button>
          </form>
        ) : (
          <p className="mt-6 text-sm text-muted-foreground">
            Откройте эту страницу по ссылке из письма. Запросить письмо можно на{" "}
            <Link to="/auth" className="text-primary underline underline-offset-4">странице входа</Link>.
          </p>
        )}
        <p className="mt-8 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-foreground">
          <Link to="/privacy" className="underline underline-offset-4">Политика конфиденциальности</Link>
          <Link to="/cookies" className="underline underline-offset-4">Настройки cookies</Link>
        </p>
      </div>
    </div>
  );
}
