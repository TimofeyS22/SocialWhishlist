"use client";

import {
  ArrowRight,
  Clock3,
  Gift,
  PartyPopper,
  ShieldCheck,
  Sparkles,
  Users,
  Wallet
} from "lucide-react";
import Link from "next/link";

import { useScrollReveal } from "@/components/use-scroll-reveal";

const features = [
  {
    icon: Gift,
    title: "Списки желаний",
    text: "Создавайте вишлисты для любого события и делитесь ссылкой с друзьями.",
    color: "text-brand-purple"
  },
  {
    icon: Users,
    title: "Без дублей",
    text: "Друзья резервируют подарки и видят актуальный статус в realtime.",
    color: "text-brand-cyan"
  },
  {
    icon: Wallet,
    title: "Скинуться вместе",
    text: "Для дорогих подарков собирайте сумму коллективно с прогресс-баром.",
    color: "text-brand-green"
  }
];

const templates = [
  { emoji: "🎂", label: "День рождения" },
  { emoji: "🎄", label: "Новый год" },
  { emoji: "📦", label: "Переезд" },
  { emoji: "💍", label: "Свадьба" },
  { emoji: "👶", label: "Рождение малыша" },
  { emoji: "🎓", label: "Выпускной" }
];

const highlights = [
  { icon: ShieldCheck, title: "Приватность", text: "Владелец не видит, кто именно выбрал подарок." },
  { icon: Clock3, title: "Realtime", text: "Резервы и сборы обновляются почти мгновенно." }
];

export default function HomePage() {
  const revealRef = useScrollReveal<HTMLElement>();

  return (
    <main ref={revealRef} className="mx-auto flex min-h-screen max-w-6xl flex-col px-4 py-8 sm:px-6 sm:py-10">
      <section data-reveal style={{ ["--reveal-delay" as string]: "40ms" }} className="glass-card-strong relative overflow-hidden rounded-3xl p-6 sm:p-10 lg:p-12">
        <div className="parallax-orb pointer-events-none absolute right-0 top-0 h-56 w-56 rounded-full bg-brand-purple/20 blur-3xl" style={{ ["--drift-x" as string]: "-18px", ["--drift-y" as string]: "20px", ["--drift-duration" as string]: "14s" }} />
        <div className="parallax-orb pointer-events-none absolute -bottom-10 left-20 h-48 w-48 rounded-full bg-brand-cyan/20 blur-3xl" style={{ ["--drift-x" as string]: "14px", ["--drift-y" as string]: "-12px", ["--drift-duration" as string]: "11s" }} />
        <div className="parallax-orb pointer-events-none absolute -left-14 top-20 h-52 w-52 rounded-full bg-brand-amber/10 blur-3xl" style={{ ["--drift-x" as string]: "20px", ["--drift-y" as string]: "10px", ["--drift-duration" as string]: "16s" }} />

        <div data-reveal style={{ ["--reveal-delay" as string]: "90ms" }} className="badge bg-brand-purple/10 text-brand-purple mb-4">
          <PartyPopper className="h-3.5 w-3.5" />
          curated product experience
        </div>

        <h1 data-reveal style={{ ["--reveal-delay" as string]: "130ms" }} className="rhythm-tight text-4xl font-black tracking-tight text-gray-900 sm:text-5xl lg:text-6xl">
          Social <span className="brand-sheen">WishList</span>
        </h1>
        <div data-reveal style={{ ["--reveal-delay" as string]: "160ms" }} className="brand-accent-line mt-3 h-1 w-44 rounded-full" />
        <p data-reveal style={{ ["--reveal-delay" as string]: "180ms" }} className="rhythm-relaxed mt-4 max-w-2xl text-lg text-gray-600 sm:text-xl">
          Социальный вишлист нового уровня: аккуратный дизайн, surprise-mode,
          совместные сборы и живая синхронизация действий друзей.
        </p>

        <div data-reveal style={{ ["--reveal-delay" as string]: "220ms" }} className="mt-8 flex flex-wrap gap-3">
          <Link href="/auth" className="btn-primary">
            Начать
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link href="/dashboard" className="btn-secondary">
            Открыть кабинет
          </Link>
        </div>

        <div className="mt-8 grid gap-3 sm:grid-cols-2">
          {highlights.map(({ icon: Icon, title, text }, index) => (
            <div
              key={title}
              data-reveal
              style={{ ["--reveal-delay" as string]: `${260 + index * 55}ms` }}
              className="highlight-card hover-lift hover-glow rounded-2xl border border-white/60 bg-white/55 p-4"
            >
              <div className="inline-flex rounded-lg bg-white/75 p-2">
                <Icon className="h-4 w-4 text-brand-cyan" />
              </div>
              <p className="mt-2 font-semibold text-gray-900">{title}</p>
              <p className="text-sm text-gray-600">{text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-8 grid gap-4 sm:grid-cols-3">
        {features.map(({ icon: Icon, title, text, color }, index) => (
          <article
            key={title}
            data-reveal
            style={{ ["--reveal-delay" as string]: `${120 + index * 70}ms` }}
            className="glass-card hover-lift hover-glow rounded-2xl p-6"
          >
            <div className={`inline-flex rounded-xl bg-white/80 p-2.5 shadow-sm ${color}`}>
              <Icon className="h-7 w-7" />
            </div>
            <h2 className="mt-4 text-xl font-bold text-gray-900">{title}</h2>
            <p className="mt-2 text-gray-600 leading-relaxed">{text}</p>
          </article>
        ))}
      </section>

      <section data-reveal style={{ ["--reveal-delay" as string]: "140ms" }} className="glass-card mt-8 rounded-2xl p-6">
        <div className="flex items-center gap-2 mb-4">
          <Sparkles className="h-5 w-5 text-brand-amber" />
          <h2 className="text-lg font-bold text-gray-900">Стартовые шаблоны</h2>
        </div>
        <div className="flex flex-wrap gap-2">
          {templates.map(({ emoji, label }) => (
            <Link
              key={label}
              href="/auth"
              className="inline-flex items-center gap-2 rounded-full border border-white/80 bg-white/70 px-4 py-2 text-sm font-medium text-gray-700 transition hover:-translate-y-0.5 hover:bg-brand-purple/5 hover:border-brand-purple/30"
            >
              <span className="text-lg">{emoji}</span>
              {label}
            </Link>
          ))}
        </div>
      </section>

      <footer data-reveal style={{ ["--reveal-delay" as string]: "180ms" }} className="mt-auto pt-10 text-center text-sm text-gray-400">
        Social WishList &copy; {new Date().getFullYear()}
      </footer>
    </main>
  );
}
