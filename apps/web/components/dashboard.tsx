"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Copy,
  Edit3,
  ExternalLink,
  Gift,
  Layers3,
  LogOut,
  PartyPopper,
  Plus,
  Sparkles,
  Trash2,
  Users,
  Wallet
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

import { api } from "@/lib/api";
import { WishItem, Wishlist } from "@/lib/types";
import { useScrollReveal } from "@/components/use-scroll-reveal";
import { useToast } from "@/components/toast-provider";
import { AnimatedNumber } from "@/components/animated-number";

type ItemsByList = Record<string, WishItem[]>;

const EMPTY_TEMPLATES = [
  { emoji: "🎂", title: "День рождения", description: "Список подарков ко дню рождения" },
  { emoji: "🎄", title: "Новый год", description: "Подарки к новогодним праздникам" },
  { emoji: "💍", title: "Свадьба", description: "Подарки и сборы к свадебному празднику" },
  { emoji: "📦", title: "Переезд", description: "Вещи для нового дома" }
];

const PRESET_THEMES = [
  { key: "birthday", label: "Birthday", emoji: "🎂", keywords: ["день рождения", "birthday"], className: "bg-fuchsia-500/10 text-fuchsia-600" },
  { key: "new-year", label: "New Year", emoji: "🎄", keywords: ["новый год", "new year"], className: "bg-emerald-500/10 text-emerald-600" },
  { key: "wedding", label: "Wedding", emoji: "💍", keywords: ["свадьба", "wedding"], className: "bg-amber-500/10 text-amber-600" }
] as const;

type ActivityEntry = { id: string; text: string; at: number };

export function Dashboard() {
  const revealRef = useScrollReveal<HTMLDivElement>();
  const { showToast } = useToast();
  const router = useRouter();
  const [token, setToken] = useState<string | null>(null);
  const [userName, setUserName] = useState<string>("");
  const [wishlists, setWishlists] = useState<Wishlist[]>([]);
  const [itemsByList, setItemsByList] = useState<ItemsByList>({});
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [itemName, setItemName] = useState("");
  const [itemPrice, setItemPrice] = useState("");
  const [itemUrl, setItemUrl] = useState("");
  const [itemNotes, setItemNotes] = useState("");
  const [itemGroupFunding, setItemGroupFunding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedWishlistId, setSelectedWishlistId] = useState<string | null>(null);
  const [showItemForm, setShowItemForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [pendingDelete, setPendingDelete] = useState<{ id: string; timer: ReturnType<typeof setTimeout> } | null>(null);
  const [editingWishlistId, setEditingWishlistId] = useState<string | null>(null);
  const [editingWishlistTitle, setEditingWishlistTitle] = useState("");
  const [editingWishlistDescription, setEditingWishlistDescription] = useState("");
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editingItemName, setEditingItemName] = useState("");
  const [activity, setActivity] = useState<ActivityEntry[]>([]);

  const selectedItems = useMemo(
    () => (selectedWishlistId ? itemsByList[selectedWishlistId] ?? [] : []),
    [itemsByList, selectedWishlistId]
  );

  const selectedWishlist = useMemo(
    () => wishlists.find((w) => w.id === selectedWishlistId),
    [wishlists, selectedWishlistId]
  );

  const metrics = useMemo(() => {
    const allItems = Object.values(itemsByList).flat();
    const funded = allItems.filter((item) => item.status === "funded").length;
    const reserved = allItems.filter((item) => item.is_reserved).length;
    return [
      { label: "Списки", value: wishlists.length, icon: Layers3 },
      { label: "Товары", value: allItems.length, icon: Gift },
      { label: "Резервы", value: reserved, icon: Users },
      { label: "Собрано", value: funded, icon: Sparkles }
    ] as Array<{ label: string; value: number; icon: LucideIcon }>;
  }, [itemsByList, wishlists.length]);

  useEffect(() => {
    const accessToken = localStorage.getItem("wishlist_access_token");
    setToken(accessToken);
    if (!accessToken) setLoading(false);
  }, []);

  useEffect(() => {
    if (!token) return;
    Promise.all([
      api.me(token).then((u) => setUserName(u.display_name)),
      api.listWishlists(token).then(async (lists) => {
        setWishlists(lists);
        if (lists.length > 0) setSelectedWishlistId(lists[0].id);
        const entries = await Promise.all(
          lists.map(async (list) => [list.id, await api.listItems(token, list.id)] as const)
        );
        setItemsByList(Object.fromEntries(entries));
      })
    ])
      .catch(() => setError("Не удалось загрузить данные"))
      .finally(() => setLoading(false));
  }, [token]);

  useEffect(() => {
    if (!selectedWishlistId) return;
    const wsBase = process.env.NEXT_PUBLIC_WS_URL ?? "ws://localhost:8100";
    const ws = new WebSocket(`${wsBase}/ws/wishlist/${selectedWishlistId}`);

    ws.onmessage = (event) => {
      try {
        const parsed = JSON.parse(event.data) as {
          type?: string;
          payload?: Record<string, unknown>;
        };
        const itemId = parsed.payload?.["itemId"];
        if (parsed.type === "item_reserved" && typeof itemId === "string") {
          setActivity((prev) => [
            { id: crypto.randomUUID(), text: "Кто-то зарезервировал подарок", at: Date.now() },
            ...prev.slice(0, 5)
          ]);
        }
        if (parsed.type === "funding_progress_updated" && typeof itemId === "string") {
          setActivity((prev) => [
            { id: crypto.randomUUID(), text: "Добавлен новый вклад в сбор", at: Date.now() },
            ...prev.slice(0, 5)
          ]);
        }
        if (parsed.type !== "wishlist_deleted") return;
        const deletedId = parsed.payload?.["wishlistId"];
        if (typeof deletedId !== "string") return;
        setWishlists((prev) => prev.filter((w) => w.id !== deletedId));
        setItemsByList((prev) => {
          const next = { ...prev };
          delete next[deletedId];
          return next;
        });
        setSelectedWishlistId((current) => (current === deletedId ? null : current));
      } catch {
        // Ignore malformed payload.
      }
    };

    return () => ws.close();
  }, [selectedWishlistId]);

  useEffect(() => {
    return () => {
      if (pendingDelete) clearTimeout(pendingDelete.timer);
    };
  }, [pendingDelete]);

  const handleLogout = useCallback(async () => {
    if (token) {
      try {
        await api.logout(token);
      } catch { /* ignore */ }
    }
    localStorage.removeItem("wishlist_access_token");
    localStorage.removeItem("wishlist_refresh_token");
    router.push("/auth");
  }, [token, router]);

  async function createWishlist(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;
    setError(null);
    try {
      const created = await api.createWishlist(token, { title, description: description || undefined });
      setWishlists((prev) => [created, ...prev]);
      setItemsByList((prev) => ({ ...prev, [created.id]: [] }));
      setSelectedWishlistId(created.id);
      setTitle("");
      setDescription("");
      showToast({ text: "Список успешно создан", kind: "success" });
    } catch (err) {
      setError(api.parseApiError(err, "Не удалось создать список"));
    }
  }

  function fillTemplate(tmpl: typeof EMPTY_TEMPLATES[number]) {
    setTitle(tmpl.title);
    setDescription(tmpl.description);
  }

  function resolvePresetTheme(listTitle: string) {
    const lower = listTitle.toLowerCase();
    return PRESET_THEMES.find((preset) => preset.keywords.some((word) => lower.includes(word))) ?? null;
  }

  async function handleDeleteWishlist(id: string) {
    if (!token || !confirm("Удалить этот список и все его товары?")) return;
    try {
      if (pendingDelete) {
        clearTimeout(pendingDelete.timer);
      }
      const removed = wishlists.find((w) => w.id === id);
      const removedItems = itemsByList[id] ?? [];
      setWishlists((prev) => prev.filter((w) => w.id !== id));
      setItemsByList((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
      if (selectedWishlistId === id) {
        const next = wishlists.filter((w) => w.id !== id);
        setSelectedWishlistId(next.length > 0 ? next[0].id : null);
      }
      const timer = setTimeout(async () => {
        try {
          await api.deleteWishlist(token, id);
          setPendingDelete(null);
          showToast({ text: "Список удален окончательно", kind: "success" });
        } catch (err) {
          setError(api.parseApiError(err, "Не удалось удалить список"));
          if (removed) {
            setWishlists((prev) => [removed, ...prev]);
            setItemsByList((prev) => ({ ...prev, [removed.id]: removedItems }));
          }
        }
      }, 7000);
      setPendingDelete({ id, timer });
      showToast({
        text: "Список перемещен в удаление",
        kind: "warning",
        durationMs: 7200,
        action: { label: "Отменить", onClick: () => {
          if (!removed) return;
          clearTimeout(timer);
          setPendingDelete(null);
          setWishlists((prev) => [removed, ...prev]);
          setItemsByList((prev) => ({ ...prev, [removed.id]: removedItems }));
          setSelectedWishlistId((current) => current ?? removed.id);
          showToast({ text: "Удаление отменено", kind: "success" });
        } }
      });
    } catch (err) {
      setError(api.parseApiError(err, "Не удалось удалить список"));
    }
  }

  async function createItem(e: React.FormEvent) {
    e.preventDefault();
    if (!token || !selectedWishlistId) return;
    setError(null);
    try {
      const body: Parameters<typeof api.createItem>[2] = {
        name: itemName,
        target_price: Number(itemPrice),
        allow_group_funding: itemGroupFunding
      };
      if (itemUrl) body.item_url = itemUrl;
      if (itemNotes) body.notes = itemNotes;
      await api.createItem(token, selectedWishlistId, body);
      const freshItems = await api.listItems(token, selectedWishlistId);
      setItemsByList((prev) => ({
        ...prev,
        [selectedWishlistId]: freshItems
      }));
      setItemName("");
      setItemPrice("");
      setItemUrl("");
      setItemNotes("");
      setItemGroupFunding(false);
      setShowItemForm(false);
      showToast({ text: "Подарок добавлен", kind: "success" });
    } catch (err) {
      setError(api.parseApiError(err, "Не удалось добавить товар"));
    }
  }

  async function handleDeleteItem(itemId: string) {
    if (!token || !selectedWishlistId || !confirm("Удалить этот товар?")) return;
    try {
      await api.deleteItem(token, selectedWishlistId, itemId);
      setItemsByList((prev) => ({
        ...prev,
        [selectedWishlistId]: (prev[selectedWishlistId] ?? []).filter((i) => i.id !== itemId)
      }));
      showToast({ text: "Подарок удален", kind: "success" });
    } catch (err) {
      setError(api.parseApiError(err, "Не удалось удалить товар"));
    }
  }

  function copyShareLink(slug: string) {
    const url = `${window.location.origin}/s/${slug}`;
    navigator.clipboard.writeText(url);
    showToast({ text: "Публичная ссылка скопирована", kind: "success" });
  }

  function copyInviteMessage(slug: string, titleText: string) {
    const url = `${window.location.origin}/s/${slug}`;
    const message = `Привет! Собираю подарки в вишлисте "${titleText}". Вот ссылка: ${url}`;
    navigator.clipboard.writeText(message);
    showToast({ text: "Готовый текст приглашения скопирован", kind: "info" });
  }

  function startEditWishlist(list: Wishlist) {
    setEditingWishlistId(list.id);
    setEditingWishlistTitle(list.title);
    setEditingWishlistDescription(list.description ?? "");
  }

  async function saveWishlistEdit(listId: string) {
    if (!token) return;
    try {
      const updated = await api.updateWishlist(token, listId, {
        title: editingWishlistTitle.trim(),
        description: editingWishlistDescription.trim() || undefined
      });
      setWishlists((prev) => prev.map((w) => (w.id === listId ? updated : w)));
      setEditingWishlistId(null);
      showToast({ text: "Список обновлен", kind: "success" });
    } catch (err) {
      setError(api.parseApiError(err, "Не удалось сохранить изменения списка"));
    }
  }

  function startEditItem(item: WishItem) {
    setEditingItemId(item.id);
    setEditingItemName(item.name);
  }

  async function saveItemEdit(itemId: string) {
    if (!token || !selectedWishlistId) return;
    try {
      const updated = await api.updateItem(token, selectedWishlistId, itemId, {
        name: editingItemName.trim()
      });
      setItemsByList((prev) => ({
        ...prev,
        [selectedWishlistId]: (prev[selectedWishlistId] ?? []).map((i) => (i.id === itemId ? updated : i))
      }));
      setEditingItemId(null);
      showToast({ text: "Название подарка обновлено", kind: "success" });
    } catch (err) {
      setError(api.parseApiError(err, "Не удалось обновить подарок"));
    }
  }

  if (!token) {
    return (
      <div className="glass-card-strong mx-auto max-w-md rounded-3xl p-8 text-center">
        <Gift className="mx-auto h-12 w-12 text-brand-purple mb-4" />
        <h2 className="text-xl font-bold text-gray-900">Нужна авторизация</h2>
        <p className="mt-2 text-gray-600">Войдите, чтобы управлять своими вишлистами.</p>
        <Link href="/auth" className="btn-primary mt-6">
          Открыть вход
        </Link>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="grid gap-6 md:grid-cols-[1.1fr_1fr]">
        <div className="glass-card rounded-3xl p-6 space-y-4">
          <div className="skeleton h-8 w-48" />
          <div className="skeleton h-12 w-full" />
          <div className="skeleton h-20 w-full" />
        </div>
        <div className="glass-card rounded-3xl p-6 space-y-4">
          <div className="skeleton h-8 w-40" />
          <div className="skeleton h-24 w-full" />
          <div className="skeleton h-24 w-full" />
        </div>
      </div>
    );
  }

  return (
    <div ref={revealRef} className="space-y-6">
      {/* Header */}
      <header data-reveal style={{ ["--reveal-delay" as string]: "40ms" }} className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-gray-900 sm:text-3xl">
            {userName ? `Привет, ${userName}!` : "Ваш кабинет подарков"}
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Управляйте списками уверенно: аккуратно, быстро, без лишних шагов.
          </p>
        </div>
        <button onClick={handleLogout} className="btn-danger">
          <LogOut className="h-4 w-4" />
          Выйти
        </button>
      </header>

      <section data-reveal style={{ ["--reveal-delay" as string]: "90ms" }} className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {metrics.map(({ label, value, icon: Icon }, index) => (
          <article key={label} className="glass-card hover-lift rounded-2xl px-4 py-3" data-reveal style={{ ["--reveal-delay" as string]: `${120 + index * 45}ms` }}>
            <div className="flex items-center justify-between">
              <span className="text-xs uppercase tracking-wide text-gray-500">{label}</span>
              <Icon className="h-4 w-4 text-brand-cyan" />
            </div>
            <p className="mt-2 text-2xl font-black text-gray-900">
              <AnimatedNumber value={value} />
            </p>
          </article>
        ))}
      </section>

      {error && (
        <div className="state-card state-error text-sm text-red-700">
          {error}
          <button className="ml-2 underline" onClick={() => setError(null)}>Скрыть</button>
        </div>
      )}

      <div data-reveal style={{ ["--reveal-delay" as string]: "120ms" }} className="grid gap-6 lg:grid-cols-[1.1fr_1fr]">
        {/* Left: Wishlists */}
        <section className="glass-card rounded-3xl p-5 sm:p-6 hover-glow">
            <div className="flex items-center justify-between gap-3 mb-5">
            <div className="flex items-center gap-2">
              <PartyPopper className="h-5 w-5 text-brand-purple" />
              <h2 className="text-xl font-bold">Мои вишлисты</h2>
            </div>
            <span className="badge bg-brand-cyan/10 text-brand-cyan">
              <Sparkles className="h-3 w-3" />
              Приватный режим
            </span>
          </div>

          <form className="space-y-3" onSubmit={createWishlist} data-testid="create-wishlist-form">
            <input
              data-testid="wishlist-title-input"
              className="input-base w-full rounded-xl px-4 py-3"
              placeholder="Название списка"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              minLength={2}
            />
            <textarea
              data-testid="wishlist-description-input"
              className="input-base w-full rounded-xl px-4 py-3 resize-none"
              placeholder="Описание (необязательно)"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
            />
            <button data-testid="create-wishlist-submit" type="submit" className="btn-primary w-full sm:w-auto">
              <Plus className="h-4 w-4" />
              Создать список
            </button>
          </form>

          <div className="mt-5 space-y-3">
            {wishlists.length === 0 && (
              <div className="rounded-2xl border-2 border-dashed border-brand-purple/30 p-5">
                <p className="text-gray-600 font-medium mb-3">
                  Начните уверенно: создайте первый вишлист или выберите шаблон:
                </p>
                <div className="flex flex-wrap gap-2">
                  {EMPTY_TEMPLATES.map((t) => (
                    <button
                      key={t.title}
                      type="button"
                      onClick={() => fillTemplate(t)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-brand-purple/20 bg-brand-purple/5 px-3 py-1.5 text-sm font-medium text-brand-purple transition hover:bg-brand-purple/10"
                    >
                      <span>{t.emoji}</span>
                      {t.title}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {wishlists.map((list, index) => (
              <div
                key={list.id}
                role="button"
                tabIndex={0}
                onClick={() => setSelectedWishlistId(list.id)}
                onKeyDown={(e) => e.key === "Enter" && setSelectedWishlistId(list.id)}
                data-testid={`wishlist-card-${list.id}`}
                data-reveal
                style={{ ["--reveal-delay" as string]: `${170 + index * 40}ms` }}
                className={`group hover-lift w-full rounded-2xl border p-4 text-left transition cursor-pointer ${
                  selectedWishlistId === list.id
                    ? "border-brand-purple/40 bg-gradient-to-r from-brand-purple/10 to-brand-cyan/5 shadow-sm"
                    : "border-white/80 bg-white/90 hover:border-brand-purple/20"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    {editingWishlistId === list.id ? (
                      <div className="space-y-2">
                        <input
                          className="input-base w-full rounded-lg px-2.5 py-1.5 text-sm font-semibold"
                          value={editingWishlistTitle}
                          onChange={(e) => setEditingWishlistTitle(e.target.value)}
                          onClick={(e) => e.stopPropagation()}
                        />
                        <input
                          className="input-base w-full rounded-lg px-2.5 py-1.5 text-xs"
                          value={editingWishlistDescription}
                          onChange={(e) => setEditingWishlistDescription(e.target.value)}
                          onClick={(e) => e.stopPropagation()}
                          placeholder="Описание"
                        />
                        <div className="flex gap-2">
                          <button
                            type="button"
                            className="btn-primary !px-3 !py-1.5 text-xs"
                            onClick={(e) => { e.stopPropagation(); saveWishlistEdit(list.id); }}
                          >
                            Сохранить
                          </button>
                          <button
                            type="button"
                            className="btn-secondary !px-3 !py-1.5 text-xs"
                            onClick={(e) => { e.stopPropagation(); setEditingWishlistId(null); }}
                          >
                            Отмена
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center gap-2">
                          <p className="font-bold text-gray-900 truncate">{list.title}</p>
                          {resolvePresetTheme(list.title) && (
                            <span className={`badge text-[10px] ${resolvePresetTheme(list.title)!.className}`}>
                              {resolvePresetTheme(list.title)!.emoji} {resolvePresetTheme(list.title)!.label}
                            </span>
                          )}
                        </div>
                        {list.description && (
                          <p className="mt-1 text-sm text-gray-500 line-clamp-2">{list.description}</p>
                        )}
                      </>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      title="Быстрое редактирование"
                      className="rounded-lg p-1.5 text-gray-400 hover:text-brand-cyan hover:bg-brand-cyan/10 transition opacity-0 group-hover:opacity-100"
                      onClick={(e) => { e.stopPropagation(); startEditWishlist(list); }}
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    {list.share_slug && (
                      <>
                        <button
                          type="button"
                          title="Скопировать ссылку"
                          className="rounded-lg p-1.5 text-brand-purple hover:bg-brand-purple/10 transition"
                          onClick={(e) => { e.stopPropagation(); copyShareLink(list.share_slug!); }}
                        >
                          <Copy className="h-4 w-4" />
                        </button>
                        <a
                          href={`/s/${list.share_slug}`}
                          target="_blank"
                          rel="noreferrer"
                          data-testid={`wishlist-public-link-${list.id}`}
                          title="Открыть публичную ссылку"
                          className="rounded-lg p-1.5 text-brand-cyan hover:bg-brand-cyan/10 transition"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <ExternalLink className="h-4 w-4" />
                        </a>
                        <button
                          type="button"
                          title="Скопировать текст приглашения"
                          className="rounded-lg p-1.5 text-brand-green hover:bg-brand-green/10 transition"
                          onClick={(e) => { e.stopPropagation(); copyInviteMessage(list.share_slug!, list.title); }}
                        >
                          <CheckCircle2 className="h-4 w-4" />
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      title="Удалить список"
                      className="rounded-lg p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 transition opacity-0 group-hover:opacity-100"
                      onClick={(e) => { e.stopPropagation(); handleDeleteWishlist(list.id); }}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                <div className="mt-2 flex items-center gap-2 text-xs text-gray-400">
                  <span>{list.currency}</span>
                  <span>&middot;</span>
                  <span>{(itemsByList[list.id] ?? []).length} товаров</span>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Right: Items */}
        <section className="glass-card rounded-3xl p-5 sm:p-6 hover-glow">
          <div className="flex items-center justify-between gap-3 mb-5">
            <h2 className="text-xl font-bold text-gray-900">
              {selectedWishlist ? selectedWishlist.title : "Товары"}
            </h2>
            {selectedWishlistId && (
              <button
                type="button"
                onClick={() => setShowItemForm(!showItemForm)}
                className="badge bg-brand-purple/10 text-brand-purple cursor-pointer hover:bg-brand-purple/20 transition"
              >
                <Plus className="h-3 w-3" />
                Добавить
              </button>
            )}
          </div>

          {showItemForm && selectedWishlistId && (
            <form
              onSubmit={createItem}
              className="mb-5 rounded-2xl border border-brand-purple/20 bg-white/80 p-4 space-y-3 motion-reveal motion-delay-1"
            >
              <input
                className="input-base w-full rounded-xl px-3 py-2.5"
                placeholder="Название товара"
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
                required
                minLength={2}
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  className="input-base rounded-xl px-3 py-2.5"
                  placeholder="Цена"
                  value={itemPrice}
                  onChange={(e) => setItemPrice(e.target.value)}
                  required
                  inputMode="decimal"
                  type="number"
                  min="1"
                  step="0.01"
                />
                <input
                  className="input-base rounded-xl px-3 py-2.5"
                  placeholder="Ссылка (необязательно)"
                  value={itemUrl}
                  onChange={(e) => setItemUrl(e.target.value)}
                  type="url"
                />
              </div>
              <input
                className="input-base w-full rounded-xl px-3 py-2.5"
                placeholder="Заметка (необязательно)"
                value={itemNotes}
                onChange={(e) => setItemNotes(e.target.value)}
              />
              <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={itemGroupFunding}
                  onChange={(e) => setItemGroupFunding(e.target.checked)}
                  className="h-4 w-4 rounded border-gray-300 text-brand-purple focus:ring-brand-purple"
                />
                <Wallet className="h-4 w-4 text-brand-cyan" />
                Разрешить совместный сбор
              </label>
              <div className="flex gap-2">
                <button type="submit" className="btn-primary flex-1 text-sm !py-2.5">
                  Добавить товар
                </button>
                <button
                  type="button"
                  onClick={() => setShowItemForm(false)}
                  className="rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-medium text-gray-600 hover:bg-gray-50 transition"
                >
                  Отмена
                </button>
              </div>
            </form>
          )}

          {!selectedWishlistId && (
            <div className="rounded-2xl border-2 border-dashed border-gray-200 p-8 text-center">
              <Gift className="mx-auto h-10 w-10 text-gray-300 mb-3" />
              <p className="text-gray-500">Выберите или создайте вишлист слева</p>
            </div>
          )}

          {selectedWishlistId && selectedItems.length === 0 && !showItemForm && (
            <div className="rounded-2xl border-2 border-dashed border-brand-cyan/30 p-6 text-center">
              <Sparkles className="mx-auto h-10 w-10 text-brand-cyan/40 mb-3" />
              <p className="text-gray-600 font-medium">Пока нет товаров</p>
              <p className="text-sm text-gray-400 mt-1">Добавьте первый подарок, чтобы поделиться списком.</p>
              <button
                type="button"
                onClick={() => setShowItemForm(true)}
                className="btn-primary mt-4 text-sm !py-2"
              >
                <Plus className="h-3.5 w-3.5" />
                Добавить товар
              </button>
            </div>
          )}

          <div className="space-y-3">
            {selectedItems.map((item, index) => {
              const progress = item.funding_progress_percent;
              const isFunded = item.status === "funded";
              const isReserved = item.is_reserved;
              return (
                <article
                  key={item.id}
                  data-reveal
                  style={{ ["--reveal-delay" as string]: `${180 + index * 35}ms` }}
                  className={`group hover-lift rounded-2xl border p-4 transition ${
                    isFunded
                      ? "border-brand-green/40 bg-brand-green/5"
                      : isReserved
                        ? "border-brand-purple/30 bg-brand-purple/5"
                        : "border-white/70 bg-white/90"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        {editingItemId === item.id ? (
                          <div className="flex w-full items-center gap-2">
                            <input
                              className="input-base w-full rounded-lg px-2.5 py-1.5 text-sm font-semibold"
                              value={editingItemName}
                              onChange={(e) => setEditingItemName(e.target.value)}
                            />
                            <button
                              type="button"
                              className="btn-primary !px-2.5 !py-1.5 text-xs"
                              onClick={() => saveItemEdit(item.id)}
                            >
                              OK
                            </button>
                            <button
                              type="button"
                              className="btn-secondary !px-2.5 !py-1.5 text-xs"
                              onClick={() => setEditingItemId(null)}
                            >
                              X
                            </button>
                          </div>
                        ) : (
                          <p className="font-bold text-gray-900 truncate">{item.name}</p>
                        )}
                        {isFunded && <span className="badge bg-brand-green/10 text-brand-green text-[10px]">Собран</span>}
                        {isReserved && !isFunded && <span className="badge bg-brand-purple/10 text-brand-purple text-[10px]">Зарезервирован</span>}
                        {item.allow_group_funding && (
                          <span title="Совместный сбор"><Users className="h-3.5 w-3.5 text-brand-cyan shrink-0" /></span>
                        )}
                      </div>
                      {item.notes && <p className="text-sm text-gray-500 mt-1">{item.notes}</p>}
                    </div>
                    <button
                      type="button"
                      title="Быстрое редактирование"
                      onClick={() => startEditItem(item)}
                      className="rounded-lg p-1.5 text-gray-300 hover:text-brand-cyan hover:bg-brand-cyan/10 transition opacity-0 group-hover:opacity-100"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      title="Удалить товар"
                      onClick={() => handleDeleteItem(item.id)}
                      className="rounded-lg p-1.5 text-gray-300 hover:text-red-500 hover:bg-red-50 transition opacity-0 group-hover:opacity-100"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="mt-3 flex items-center justify-between text-sm">
                    <span className="text-gray-600">
                      Цель: <strong>{item.target_price} {selectedWishlist?.currency}</strong>
                    </span>
                    <span className="text-gray-500">
                      Собрано: {item.funded_amount} ({progress}%)
                    </span>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-gray-100">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        isFunded ? "bg-brand-green" : "bg-gradient-to-r from-brand-purple to-brand-cyan"
                      }`}
                      style={{ width: `${Math.min(progress, 100)}%` }}
                    />
                  </div>
                  {item.item_url && (
                    <a
                      href={item.item_url}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-2 inline-flex items-center gap-1 text-xs text-brand-cyan hover:underline"
                    >
                      <ExternalLink className="h-3 w-3" />
                      Ссылка на товар
                    </a>
                  )}
                </article>
              );
            })}
          </div>
        </section>

        <aside className="glass-card rounded-3xl p-5 sm:p-6 hover-glow">
          <h3 className="text-base font-bold text-gray-900">Лента активности</h3>
          <p className="mt-1 text-xs text-gray-500">Без раскрытия личности дарителей.</p>
          <div className="mt-4 space-y-2">
            {activity.length === 0 && (
              <div className="state-card state-empty text-sm text-gray-600">
                Пока нет событий. Когда друзья начнут взаимодействовать, вы увидите обновления здесь.
              </div>
            )}
            {activity.map((entry) => (
              <div key={entry.id} className="rounded-xl border border-white/70 bg-white/70 px-3 py-2 text-sm">
                <p className="text-gray-800">{entry.text}</p>
                <p className="text-xs text-gray-400">{new Date(entry.at).toLocaleTimeString()}</p>
              </div>
            ))}
          </div>
        </aside>
      </div>

    </div>
  );
}
