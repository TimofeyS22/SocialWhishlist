"use client";

import { useEffect, useMemo, useState } from "react";
import { Gift, Heart, Sparkles, Users, X } from "lucide-react";

import { api } from "@/lib/api";
import { PublicWishlist, RealtimeEvent, WishItem } from "@/lib/types";
import { useScrollReveal } from "@/components/use-scroll-reveal";

const WS_URL = process.env.NEXT_PUBLIC_WS_URL ?? "ws://localhost:8100";

interface ContributeModalProps {
  item: WishItem;
  currency: string;
  minContribution: string;
  onClose: () => void;
  onSubmit: (amount: number) => Promise<void>;
}

function ContributeModal({ item, currency, minContribution, onClose, onSubmit }: ContributeModalProps) {
  const [amount, setAmount] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const remaining = Math.max(0, Number(item.target_price) - Number(item.funded_amount));
  const presets = [
    Math.max(Number(minContribution), Math.round(remaining * 0.25)),
    Math.max(Number(minContribution), Math.round(remaining * 0.5)),
    remaining
  ].filter((v, i, a) => a.indexOf(v) === i && v > 0);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const val = Number(amount);
    if (!Number.isFinite(val) || val <= 0) {
      setErr("Укажите корректную сумму");
      return;
    }
    setSubmitting(true);
    setErr(null);
    try {
      await onSubmit(val);
      onClose();
    } catch (error) {
      setErr(api.parseApiError(error, "Не удалось внести взнос"));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold text-gray-900">Внести вклад</h3>
          <button onClick={onClose} className="rounded-lg p-1.5 hover:bg-gray-100 transition">
            <X className="h-5 w-5 text-gray-400" />
          </button>
        </div>

        <div className="rounded-xl bg-brand-cyan/5 border border-brand-cyan/20 p-3 mb-4">
          <p className="font-semibold text-gray-900">{item.name}</p>
          <p className="text-sm text-gray-500 mt-1">
            Цель: {item.target_price} {currency} &middot; Собрано: {item.funded_amount} ({item.funding_progress_percent}%)
          </p>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-gray-100">
            <div
              className="h-full rounded-full bg-gradient-to-r from-brand-cyan to-brand-green"
              style={{ width: `${Math.min(item.funding_progress_percent, 100)}%` }}
            />
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Сумма взноса ({currency})
            </label>
            <input
              type="number"
              min={minContribution}
              step="0.01"
              className="input-base w-full rounded-xl px-4 py-3 text-lg font-semibold"
              placeholder={`Мин. ${minContribution}`}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              autoFocus
              required
            />
          </div>

          {presets.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {presets.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setAmount(String(p))}
                  className={`rounded-full border px-3 py-1.5 text-sm font-medium transition ${
                    amount === String(p)
                      ? "border-brand-cyan bg-brand-cyan/10 text-brand-cyan"
                      : "border-gray-200 bg-white text-gray-600 hover:border-brand-cyan/40"
                  }`}
                >
                  {p} {currency}
                </button>
              ))}
            </div>
          )}

          {err && <p className="text-sm text-red-600">{err}</p>}

          <button type="submit" disabled={submitting} className="btn-primary w-full">
            <Heart className="h-4 w-4" />
            {submitting ? "Отправка..." : "Внести вклад"}
          </button>
        </form>
      </div>
    </div>
  );
}

export function PublicWishlistView({ slug }: { slug: string }) {
  const revealRef = useScrollReveal<HTMLDivElement>();
  const [wishlist, setWishlist] = useState<PublicWishlist | null>(null);
  const [guestAlias, setGuestAlias] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [contributeItem, setContributeItem] = useState<WishItem | null>(null);
  const [loading, setLoading] = useState(true);

  const wishlistId = wishlist?.id;

  useEffect(() => {
    api
      .getPublicWishlist(slug)
      .then(setWishlist)
      .catch((err) => setError(err instanceof Error ? err.message : "Не удалось загрузить список"))
      .finally(() => setLoading(false));
  }, [slug]);

  useEffect(() => {
    if (!wishlistId) return;
    const ws = new WebSocket(`${WS_URL}/ws/wishlist/${wishlistId}`);

    ws.onmessage = (event) => {
      try {
        const parsed = JSON.parse(event.data) as RealtimeEvent;
        if (parsed.type === "wishlist_deleted") {
          setWishlist(null);
          setError("Этот вишлист был удален владельцем.");
          return;
        }
        setWishlist((prev) => {
          if (!prev) return prev;
          return { ...prev, items: prev.items.map((item) => applyRealtime(item, parsed)) };
        });
      } catch { /* ignore malformed */ }
    };

    return () => ws.close();
  }, [wishlistId]);

  const reserve = async (itemId: string) => {
    if (!guestAlias.trim()) {
      setError("Укажите ваше имя/ник перед резервом");
      return;
    }
    setError(null);
    try {
      await api.reserveItem(slug, itemId, guestAlias.trim());
      const fresh = await api.getPublicWishlist(slug);
      setWishlist(fresh);
    } catch (err) {
      setError(api.parseApiError(err, "Не удалось зарезервировать"));
    }
  };

  const handleContribute = async (itemId: string, amount: number) => {
    if (!guestAlias.trim()) throw new Error("Укажите ваше имя/ник");
    await api.contribute(slug, itemId, guestAlias.trim(), amount);
    const fresh = await api.getPublicWishlist(slug);
    setWishlist(fresh);
  };

  const items = useMemo(() => wishlist?.items ?? [], [wishlist]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="glass-card rounded-3xl p-6 space-y-4">
          <div className="skeleton h-10 w-64" />
          <div className="skeleton h-6 w-96" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {[1, 2, 3].map((i) => (
            <div key={i} className="glass-card rounded-3xl p-6 space-y-3">
              <div className="skeleton h-6 w-40" />
              <div className="skeleton h-4 w-24" />
              <div className="skeleton h-2 w-full" />
              <div className="skeleton h-10 w-32" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (error && !wishlist) {
    return (
      <div className="glass-card-strong mx-auto max-w-md rounded-3xl p-8 text-center">
        <Gift className="mx-auto h-12 w-12 text-red-300 mb-4" />
        <h2 className="text-xl font-bold text-gray-900">Список не найден</h2>
        <p className="mt-2 text-gray-600">{error}</p>
      </div>
    );
  }

  if (!wishlist) return null;

  return (
    <div ref={revealRef} className="space-y-6">
      {contributeItem && (
        <ContributeModal
          item={contributeItem}
          currency={wishlist.currency}
          minContribution={wishlist.min_contribution}
          onClose={() => setContributeItem(null)}
          onSubmit={(amount) => handleContribute(contributeItem.id, amount)}
        />
      )}

      <section data-reveal style={{ ["--reveal-delay" as string]: "60ms" }} className="glass-card-strong hover-glow rounded-3xl p-5 sm:p-8">
        <div className="badge bg-brand-purple/10 text-brand-purple mb-3">
          <Sparkles className="h-3 w-3" />
          Публичный вишлист
        </div>
        <h1 className="rhythm-tight text-3xl font-extrabold text-gray-900 sm:text-4xl">{wishlist.title}</h1>
        <p className="rhythm-relaxed mt-2 text-gray-600 text-lg">{wishlist.description ?? "Список подарков."}</p>

        <div className="mt-5 flex flex-wrap items-end gap-3">
          <div className="flex-1 min-w-[200px]">
            <label className="block text-sm font-medium text-gray-600 mb-1">Ваше имя / ник</label>
            <input
              value={guestAlias}
              onChange={(e) => setGuestAlias(e.target.value)}
              placeholder="Введите имя"
              className="input-base w-full rounded-xl px-4 py-2.5"
            />
          </div>
          <p className="text-xs text-gray-400 pb-2">
            Владелец не увидит, кто именно дарит.
          </p>
        </div>
      </section>

      {error && (
        <div className="state-card state-error text-sm text-red-700">
          {error}
          <button className="ml-2 underline" onClick={() => setError(null)}>Скрыть</button>
        </div>
      )}

      <section className="glass-card rounded-3xl p-5 sm:p-6">
        <h3 className="text-base font-bold text-gray-900">Как это работает</h3>
        <p className="mt-1 text-sm text-gray-600">
          Вы можете резервировать подарки или участвовать в совместном сборе. Владелец не видит, кто именно что выбрал.
        </p>
        <ul className="mt-3 space-y-2 text-sm text-gray-600">
          <li>• Резерв блокирует подарок от дублей.</li>
          <li>• Взносы отображаются как общий прогресс.</li>
          <li>• Имена гостей не раскрываются владельцу списка.</li>
        </ul>
      </section>

      <section data-reveal style={{ ["--reveal-delay" as string]: "110ms" }} className="grid gap-4 sm:grid-cols-2">
        {items.length === 0 && (
          <article className="sm:col-span-2 glass-card rounded-3xl border-2 border-dashed border-brand-purple/30 p-10 text-center">
            <Gift className="mx-auto h-12 w-12 text-brand-purple/30 mb-3" />
            <p className="text-lg font-medium text-gray-600">Этот вишлист пока пуст</p>
            <p className="text-sm text-gray-400 mt-1">Загляни позже!</p>
          </article>
        )}
        {items.map((item, index) => {
          const isFunded = item.status === "funded";
          const isReserved = item.is_reserved;
          const progress = item.funding_progress_percent;
          return (
            <article
              key={item.id}
              data-reveal
              style={{ ["--reveal-delay" as string]: `${150 + index * 45}ms` }}
              className={`glass-card hover-lift rounded-3xl p-5 sm:p-6 transition ${
                isFunded ? "ring-2 ring-brand-green/30" : ""
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <h2 className="text-xl font-bold text-gray-900">{item.name}</h2>
                  <p className="text-sm text-gray-500 mt-0.5">
                    Цель: {item.target_price} {wishlist.currency}
                  </p>
                </div>
                {item.allow_group_funding ? (
                  <div className="shrink-0 rounded-xl bg-brand-cyan/10 p-2">
                    <Users className="h-5 w-5 text-brand-cyan" />
                  </div>
                ) : (
                  <div className="shrink-0 rounded-xl bg-brand-purple/10 p-2">
                    <Gift className="h-5 w-5 text-brand-purple" />
                  </div>
                )}
              </div>

              {item.notes && <p className="mt-3 text-sm text-gray-600 leading-relaxed">{item.notes}</p>}

              <div className="mt-4">
                <div className="flex items-center justify-between text-sm mb-1.5">
                  <span className="text-gray-500">
                    Собрано: {item.funded_amount} {wishlist.currency}
                  </span>
                  <span className={`font-semibold ${isFunded ? "text-brand-green" : "text-gray-700"}`}>
                    {progress}%
                  </span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-gray-100">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      isFunded ? "bg-brand-green" : "bg-gradient-to-r from-brand-purple to-brand-cyan"
                    }`}
                    style={{ width: `${Math.min(progress, 100)}%` }}
                  />
                </div>
              </div>

              {isFunded && (
                <div className="mt-4 badge bg-brand-green/10 text-brand-green">
                  <Sparkles className="h-3 w-3" />
                  Сумма собрана!
                </div>
              )}

              {!isFunded && (
                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => reserve(item.id)}
                    disabled={isReserved}
                    className="btn-primary text-sm !py-2 !px-4"
                  >
                    <Gift className="h-3.5 w-3.5" />
                    {isReserved ? "Зарезервирован" : "Зарезервировать"}
                  </button>
                  {item.allow_group_funding && (
                    <button
                      type="button"
                      onClick={() => {
                        if (!guestAlias.trim()) {
                          setError("Укажите ваше имя/ник перед взносом");
                          return;
                        }
                        setContributeItem(item);
                      }}
                      className="btn-secondary text-sm !py-2 !px-4"
                    >
                      <Heart className="h-3.5 w-3.5" />
                      Внести вклад
                    </button>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </section>

      <footer className="text-center text-sm text-gray-400 py-6">
        Social WishList &middot; Владелец не видит, кто дарит
      </footer>
    </div>
  );
}

function applyRealtime(item: WishItem, event: RealtimeEvent): WishItem {
  const payload = event.payload as Record<string, unknown>;
  if (event.type === "item_reserved" && payload["itemId"] === item.id) {
    return { ...item, is_reserved: true, status: "reserved" };
  }
  if (event.type === "reservation_released" && payload["itemId"] === item.id) {
    return { ...item, is_reserved: Boolean(payload["isReserved"]), status: payload["isReserved"] ? "reserved" : "available" };
  }
  if (event.type === "funding_progress_updated" && payload["itemId"] === item.id) {
    return {
      ...item,
      funded_amount: String(payload["fundedAmount"] ?? item.funded_amount),
      funding_progress_percent: Number(payload["progressPercent"] ?? item.funding_progress_percent),
      status: Number(payload["progressPercent"]) >= 100 ? "funded" : item.status
    };
  }
  return item;
}
