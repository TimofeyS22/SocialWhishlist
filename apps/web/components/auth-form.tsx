"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, LockKeyhole, Mail, Sparkles, UserRound } from "lucide-react";
import Link from "next/link";

import { api } from "@/lib/api";
import { useScrollReveal } from "@/components/use-scroll-reveal";

export function AuthForm() {
  const revealRef = useScrollReveal<HTMLDivElement>();
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (mode === "register") {
        await api.register(email, password, displayName);
      }
      const tokens = await api.login(email, password);
      localStorage.setItem("wishlist_access_token", tokens.access_token);
      localStorage.setItem("wishlist_refresh_token", tokens.refresh_token);
      router.push("/dashboard");
    } catch (err) {
      setError(api.parseApiError(err, "Ошибка авторизации"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div ref={revealRef} className="glass-card-strong relative mx-auto w-full max-w-md overflow-hidden rounded-3xl p-6 sm:p-8" data-reveal style={{ ["--reveal-delay" as string]: "60ms" }}>
      <div className="parallax-orb pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-brand-purple/20 blur-2xl" style={{ ["--drift-duration" as string]: "10s" }} />
      <div className="parallax-orb pointer-events-none absolute -left-6 bottom-10 h-20 w-20 rounded-full bg-brand-cyan/20 blur-2xl" style={{ ["--drift-duration" as string]: "12s", ["--drift-x" as string]: "8px", ["--drift-y" as string]: "-8px" }} />
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-sm text-gray-400 hover:text-brand-purple transition mb-6"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        На главную
      </Link>

      <div className="badge bg-brand-purple/10 text-brand-purple mb-4">
        <Sparkles className="h-3.5 w-3.5" />
        Social WishList
      </div>
      <h1 data-reveal style={{ ["--reveal-delay" as string]: "120ms" }} className="rhythm-tight text-2xl font-extrabold text-gray-900">
        {mode === "login" ? "Войти" : "Создать аккаунт"}
      </h1>
      <p data-reveal style={{ ["--reveal-delay" as string]: "160ms" }} className="rhythm-relaxed mt-2 text-gray-600">
        {mode === "login"
          ? "Введите email и пароль для доступа к вашим вишлистам."
          : "Создайте аккаунт, чтобы начать делиться подарками."}
      </p>

      <form onSubmit={onSubmit} className="mt-6 space-y-4" data-reveal style={{ ["--reveal-delay" as string]: "200ms" }}>
        {mode === "register" && (
          <label className="relative block">
            <UserRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              data-testid="auth-display-name-input"
              className="input-base w-full rounded-xl py-3 pl-11 pr-4"
              placeholder="Ваше имя"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              required
              minLength={2}
            />
          </label>
        )}
        <label className="relative block">
          <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input
            data-testid="auth-email-input"
            type="email"
            className="input-base w-full rounded-xl py-3 pl-11 pr-4"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </label>
        <label className="relative block">
          <LockKeyhole className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input
            data-testid="auth-password-input"
            type="password"
            className="input-base w-full rounded-xl py-3 pl-11 pr-4"
            placeholder="Пароль (мин. 8 символов)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={8}
          />
        </label>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <button
          data-testid="auth-submit-button"
          type="submit"
          disabled={loading}
          className="btn-primary w-full hover-glow"
        >
          {loading ? "Подождите..." : mode === "login" ? "Войти" : "Зарегистрироваться"}
        </button>
      </form>

      <div className="mt-5 text-center">
        <button
          data-testid="auth-toggle-mode-button"
          type="button"
          onClick={() => { setMode(mode === "login" ? "register" : "login"); setError(null); }}
          className="text-sm font-medium text-brand-purple hover:underline"
        >
          {mode === "login" ? "Нет аккаунта? Зарегистрироваться" : "Уже есть аккаунт? Войти"}
        </button>
      </div>
    </div>
  );
}
