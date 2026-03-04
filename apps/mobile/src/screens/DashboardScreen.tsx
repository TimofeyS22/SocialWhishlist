import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  LayoutAnimation,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  UIManager,
  View,
} from 'react-native';

import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { AnimatedNumber } from '../components/animated-number';
import { StaggerAppear } from '../components/stagger-appear';
import { DashboardSkeleton, EmptyState, ErrorState } from '../components/state-blocks';
import { api, parseApiError } from '../lib/api';
import { WS_URL } from '../lib/config';
import { ThemeColors } from '../theme';
import { RealtimeEvent, WishItem, Wishlist } from '../types';

type Props = { navigation: any };
type ItemsByList = Record<string, WishItem[]>;
type ActivityEntry = { id: string; text: string; at: number };
type Styles = ReturnType<typeof createStyles>;

const WishlistRow = memo(function WishlistRow({
  styles,
  index,
  list,
  count,
  selected,
  isEditing,
  editingTitle,
  editingDescription,
  onChangeEditingTitle,
  onChangeEditingDescription,
  onStartEdit,
  onSaveEdit,
  onCancelEdit,
  onPress,
  onOpenPublic,
  onShareCode,
  onDelete,
}: {
  styles: Styles;
  index: number;
  list: Wishlist;
  count: number;
  selected: boolean;
  isEditing: boolean;
  editingTitle: string;
  editingDescription: string;
  onChangeEditingTitle: (value: string) => void;
  onChangeEditingDescription: (value: string) => void;
  onStartEdit: (wishlist: Wishlist) => void;
  onSaveEdit: (id: string) => void;
  onCancelEdit: () => void;
  onPress: (id: string) => void;
  onOpenPublic: (wishlist: Wishlist) => void;
  onShareCode: (slug: string, title: string) => void;
  onDelete: (id: string) => void;
}) {
  return (
    <StaggerAppear index={index}>
      <Pressable
        onPress={() => onPress(list.id)}
        style={({ pressed }) => [
          styles.listCard,
          selected ? styles.listCardSelected : null,
          pressed ? styles.cardPressed : null,
        ]}
      >
      {isEditing ? (
        <View style={styles.editWrap}>
          <TextInput
            value={editingTitle}
            onChangeText={onChangeEditingTitle}
            style={styles.input}
            placeholder="Название"
            placeholderTextColor="#7f89ad"
          />
          <TextInput
            value={editingDescription}
            onChangeText={onChangeEditingDescription}
            style={styles.input}
            placeholder="Описание"
            placeholderTextColor="#7f89ad"
          />
        </View>
      ) : (
        <>
          <Text style={styles.listTitle}>{list.title}</Text>
          <Text style={styles.listMeta}>{count} товаров</Text>
          {list.share_slug ? (
            <Text style={styles.listCode}>Код: {list.share_slug}</Text>
          ) : null}
        </>
      )}
        <View style={styles.row}>
        {isEditing ? (
          <>
            <Pressable style={styles.smallBtn} onPress={() => onSaveEdit(list.id)}>
              <Text style={styles.smallBtnText}>Сохранить</Text>
            </Pressable>
            <Pressable style={styles.smallBtn} onPress={onCancelEdit}>
              <Text style={styles.smallBtnText}>Отмена</Text>
            </Pressable>
          </>
        ) : (
          <Pressable style={styles.smallBtn} onPress={() => onStartEdit(list)}>
            <Text style={styles.smallBtnText}>Изменить</Text>
          </Pressable>
        )}
        {list.share_slug ? (
          <Pressable
            style={styles.smallBtn}
            onPress={() => onOpenPublic(list)}
          >
            <Text style={styles.smallBtnText}>Публичный</Text>
          </Pressable>
        ) : null}
        {list.share_slug ? (
          <Pressable
            style={styles.smallBtn}
            onPress={() => onShareCode(list.share_slug as string, list.title)}
          >
            <Text style={styles.smallBtnText}>Поделиться кодом</Text>
          </Pressable>
        ) : null}
        <Pressable style={styles.smallBtnDanger} onPress={() => onDelete(list.id)}>
          <Text style={styles.smallBtnText}>Удалить</Text>
        </Pressable>
        </View>
      </Pressable>
    </StaggerAppear>
  );
});

const ItemRow = memo(function ItemRow({
  styles,
  index,
  item,
  currency,
  isEditing,
  editingName,
  onChangeEditingName,
  onStartEdit,
  onSaveEdit,
  onCancelEdit,
  onDelete,
}: {
  styles: Styles;
  index: number;
  item: WishItem;
  currency: string;
  isEditing: boolean;
  editingName: string;
  onChangeEditingName: (value: string) => void;
  onStartEdit: (item: WishItem) => void;
  onSaveEdit: (id: string) => void;
  onCancelEdit: () => void;
  onDelete: (id: string) => void;
}) {
  return (
    <StaggerAppear index={index}>
      <View style={styles.itemCardAnimated}>
      {isEditing ? (
        <TextInput
          value={editingName}
          onChangeText={onChangeEditingName}
          style={styles.input}
          placeholder="Название товара"
          placeholderTextColor="#7f89ad"
        />
      ) : (
        <Text style={styles.itemName}>{item.name}</Text>
      )}
      <Text style={styles.itemMeta}>
        Цель: {item.target_price} {currency}
      </Text>
      <Text style={styles.itemMeta}>
        Собрано: {item.funded_amount} ({item.funding_progress_percent}%)
      </Text>
        <View style={styles.row}>
        <Text style={styles.itemStatus}>
          {item.status === 'funded'
            ? 'Собран'
            : item.is_reserved
              ? 'Зарезервирован'
              : 'Доступен'}
        </Text>
        {isEditing ? (
          <>
            <Pressable style={styles.smallBtn} onPress={() => onSaveEdit(item.id)}>
              <Text style={styles.smallBtnText}>Сохранить</Text>
            </Pressable>
            <Pressable style={styles.smallBtn} onPress={onCancelEdit}>
              <Text style={styles.smallBtnText}>Отмена</Text>
            </Pressable>
          </>
        ) : (
          <Pressable style={styles.smallBtn} onPress={() => onStartEdit(item)}>
            <Text style={styles.smallBtnText}>Изменить</Text>
          </Pressable>
        )}
        <Pressable style={styles.smallBtnDanger} onPress={() => onDelete(item.id)}>
          <Text style={styles.smallBtnText}>Удалить</Text>
        </Pressable>
        </View>
      </View>
    </StaggerAppear>
  );
});

const MetricCard = memo(function MetricCard({
  styles,
  label,
  value,
}: {
  styles: Styles;
  label: string;
  value: number;
}) {
  const scale = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    Animated.sequence([
      Animated.spring(scale, {
        toValue: 1.08,
        speed: 22,
        bounciness: 9,
        useNativeDriver: true,
      }),
      Animated.spring(scale, {
        toValue: 1,
        speed: 20,
        bounciness: 8,
        useNativeDriver: true,
      }),
    ]).start();
  }, [scale, value]);

  return (
    <Animated.View style={[styles.metricCard, { transform: [{ scale }] }]}>
      <AnimatedNumber value={value} textProps={{ style: styles.metricValue }} />
      <Text style={styles.metricLabel}>{label}</Text>
    </Animated.View>
  );
});

function applyRealtime(item: WishItem, event: RealtimeEvent): WishItem {
  const payloadItemId = event.payload?.itemId;
  if (typeof payloadItemId !== 'string' || payloadItemId !== item.id) {
    return item;
  }
  if (event.type === 'item_reserved') {
    return { ...item, is_reserved: true, status: 'reserved' };
  }
  if (event.type === 'reservation_released') {
    return { ...item, is_reserved: false, status: 'available' };
  }
  if (event.type === 'funding_progress_updated') {
    return {
      ...item,
      funded_amount: String(event.payload?.fundedAmount ?? item.funded_amount),
      funding_progress_percent: Number(
        event.payload?.progressPercent ?? item.funding_progress_percent,
      ),
      status:
        Number(event.payload?.progressPercent ?? 0) >= 100 ? 'funded' : item.status,
    };
  }
  return item;
}

function isAuthErrorMessage(message: string) {
  const normalized = message.toLowerCase();
  return (
    normalized.includes('invalid token') ||
    normalized.includes('not authenticated') ||
    normalized.includes('token is invalid') ||
    normalized.includes('401')
  );
}

export function DashboardScreen({ navigation }: Props) {
  const { accessToken, clearTokens } = useAuth();
  const { colors, mode, toggleTheme } = useTheme();
  const { showToast } = useToast();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [wishlists, setWishlists] = useState<Wishlist[]>([]);
  const [itemsByList, setItemsByList] = useState<ItemsByList>({});
  const [selectedWishlistId, setSelectedWishlistId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [itemName, setItemName] = useState('');
  const [itemPrice, setItemPrice] = useState('');
  const [itemNotes, setItemNotes] = useState('');
  const [itemGroupFunding, setItemGroupFunding] = useState(false);
  const [editingWishlistId, setEditingWishlistId] = useState<string | null>(null);
  const [editingWishlistTitle, setEditingWishlistTitle] = useState('');
  const [editingWishlistDescription, setEditingWishlistDescription] = useState('');
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editingItemName, setEditingItemName] = useState('');
  const [activity, setActivity] = useState<ActivityEntry[]>([]);

  const pendingWishlistDeletes = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const pendingItemDeletes = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
    UIManager.setLayoutAnimationEnabledExperimental(true);
  }

  const selectedWishlist = useMemo(
    () => wishlists.find(w => w.id === selectedWishlistId),
    [wishlists, selectedWishlistId],
  );
  const selectedItems = useMemo(
    () => (selectedWishlistId ? itemsByList[selectedWishlistId] ?? [] : []),
    [itemsByList, selectedWishlistId],
  );
  const metrics = useMemo(() => {
    const allItems = Object.values(itemsByList).flat();
    const funded = allItems.filter(item => item.status === 'funded').length;
    const reserved = allItems.filter(item => item.is_reserved).length;
    return [
      { label: 'Списки', value: wishlists.length },
      { label: 'Товары', value: allItems.length },
      { label: 'Резервы', value: reserved },
      { label: 'Собрано', value: funded },
    ];
  }, [itemsByList, wishlists.length]);

  const loadDashboard = useCallback(async () => {
    if (!accessToken) {
      return;
    }
    setLoading(true);
    try {
      const [user, lists] = await Promise.all([
        api.me(accessToken),
        api.listWishlists(accessToken),
      ]);
      const entries = await Promise.all(
        lists.map(async list => [list.id, await api.listItems(accessToken, list.id)] as const),
      );
      setName(user.display_name);
      setWishlists(lists);
      setItemsByList(Object.fromEntries(entries));
      if (!selectedWishlistId && lists.length > 0) {
        setSelectedWishlistId(lists[0].id);
      }
      setError(null);
    } catch (err) {
      const message = parseApiError(err, 'Не удалось загрузить данные');
      if (isAuthErrorMessage(message)) {
        setError(null);
        await clearTokens();
        showToast({ text: 'Сессия истекла. Войдите снова.', kind: 'info' });
        return;
      }
      setError(message);
    } finally {
      setLoading(false);
    }
  }, [accessToken, clearTokens, selectedWishlistId, showToast]);

  useEffect(() => {
    loadDashboard().catch(() => {
      // Error is already handled in loadDashboard().
    });
  }, [loadDashboard]);

  useEffect(() => {
    if (!selectedWishlistId) {
      return;
    }
    const ws = new WebSocket(`${WS_URL}/ws/wishlist/${selectedWishlistId}`);
    ws.onmessage = event => {
      try {
        const parsed = JSON.parse(event.data) as RealtimeEvent;
        if (parsed.type === 'wishlist_deleted') {
          const deletedId = parsed.payload?.wishlistId;
          if (typeof deletedId !== 'string') {
            return;
          }
          setWishlists(prev => prev.filter(w => w.id !== deletedId));
          setItemsByList(prev => {
            const next = { ...prev };
            delete next[deletedId];
            return next;
          });
          setSelectedWishlistId(prev => (prev === deletedId ? null : prev));
          return;
        }
        if (parsed.type === 'item_reserved') {
          setActivity(prev => [
            { id: `r-${Date.now()}`, text: 'Кто-то зарезервировал подарок', at: Date.now() },
            ...prev.slice(0, 6),
          ]);
        }
        if (parsed.type === 'funding_progress_updated') {
          setActivity(prev => [
            { id: `f-${Date.now()}`, text: 'Добавлен новый вклад в сбор', at: Date.now() },
            ...prev.slice(0, 6),
          ]);
        }
        setItemsByList(prev => ({
          ...prev,
          [selectedWishlistId]: (prev[selectedWishlistId] ?? []).map(item =>
            applyRealtime(item, parsed),
          ),
        }));
      } catch {
        // Ignore malformed payload.
      }
    };
    return () => ws.close();
  }, [selectedWishlistId]);

  const createWishlist = useCallback(async () => {
    if (!accessToken) {
      return;
    }
    try {
      const created = await api.createWishlist(accessToken, {
        title: title.trim(),
        description: description.trim() || undefined,
      });
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      setWishlists(prev => [created, ...prev]);
      setItemsByList(prev => ({ ...prev, [created.id]: [] }));
      setSelectedWishlistId(created.id);
      setTitle('');
      setDescription('');
      showToast({ text: 'Список создан', kind: 'success' });
    } catch (err) {
      showToast({ text: parseApiError(err, 'Не удалось создать список'), kind: 'error' });
    }
  }, [accessToken, description, showToast, title]);

  const startEditWishlist = useCallback((wishlist: Wishlist) => {
    setEditingWishlistId(wishlist.id);
    setEditingWishlistTitle(wishlist.title);
    setEditingWishlistDescription(wishlist.description ?? '');
  }, []);

  const saveWishlistEdit = useCallback(
    async (wishlistId: string) => {
      if (!accessToken) {
        return;
      }
      try {
        const updated = await api.updateWishlist(accessToken, wishlistId, {
          title: editingWishlistTitle.trim(),
          description: editingWishlistDescription.trim() || undefined,
        });
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        setWishlists(prev => prev.map(w => (w.id === wishlistId ? updated : w)));
        setEditingWishlistId(null);
        showToast({ text: 'Список обновлен', kind: 'success' });
      } catch (err) {
        showToast({ text: parseApiError(err, 'Не удалось обновить список'), kind: 'error' });
      }
    },
    [accessToken, editingWishlistDescription, editingWishlistTitle, showToast],
  );

  const deleteWishlist = useCallback(
    (wishlistId: string) => {
      if (!accessToken) {
        return;
      }
      const snapshotList = wishlists.find(w => w.id === wishlistId);
      const snapshotItems = itemsByList[wishlistId] ?? [];
      const listIndex = wishlists.findIndex(w => w.id === wishlistId);
      if (!snapshotList) {
        return;
      }

      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      setWishlists(prev => prev.filter(w => w.id !== wishlistId));
      setItemsByList(prev => {
        const next = { ...prev };
        delete next[wishlistId];
        return next;
      });
      setSelectedWishlistId(prev => (prev === wishlistId ? null : prev));

      const timeoutId = setTimeout(() => {
        api.deleteWishlist(accessToken, wishlistId).catch(err => {
          showToast({ text: parseApiError(err, 'Ошибка удаления'), kind: 'error' });
          setWishlists(prev => {
            const next = [...prev];
            next.splice(Math.max(0, listIndex), 0, snapshotList);
            return next;
          });
          setItemsByList(prev => ({ ...prev, [wishlistId]: snapshotItems }));
        });
        delete pendingWishlistDeletes.current[wishlistId];
      }, 7000);
      pendingWishlistDeletes.current[wishlistId] = timeoutId;

      showToast({
        text: 'Список удалится через 7 секунд',
        kind: 'info',
        durationMs: 7200,
        actionLabel: 'Отменить',
        onAction: () => {
          const pending = pendingWishlistDeletes.current[wishlistId];
          if (pending) {
            clearTimeout(pending);
            delete pendingWishlistDeletes.current[wishlistId];
          }
          LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
          setWishlists(prev => {
            const next = [...prev];
            next.splice(Math.max(0, listIndex), 0, snapshotList);
            return next;
          });
          setItemsByList(prev => ({ ...prev, [wishlistId]: snapshotItems }));
          setSelectedWishlistId(snapshotList.id);
        },
      });
    },
    [accessToken, itemsByList, showToast, wishlists],
  );

  const createItem = useCallback(async () => {
    if (!accessToken || !selectedWishlistId) {
      return;
    }
    try {
      await api.createItem(accessToken, selectedWishlistId, {
        name: itemName.trim(),
        target_price: Number(itemPrice),
        notes: itemNotes.trim() || undefined,
        allow_group_funding: itemGroupFunding,
      });
      const freshItems = await api.listItems(accessToken, selectedWishlistId);
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      setItemsByList(prev => ({ ...prev, [selectedWishlistId]: freshItems }));
      setItemName('');
      setItemPrice('');
      setItemNotes('');
      setItemGroupFunding(false);
      showToast({ text: 'Подарок добавлен', kind: 'success' });
    } catch (err) {
      showToast({ text: parseApiError(err, 'Не удалось добавить товар'), kind: 'error' });
    }
  }, [
    accessToken,
    itemGroupFunding,
    itemName,
    itemNotes,
    itemPrice,
    selectedWishlistId,
    showToast,
  ]);

  const startEditItem = useCallback((item: WishItem) => {
    setEditingItemId(item.id);
    setEditingItemName(item.name);
  }, []);

  const saveItemEdit = useCallback(
    async (itemId: string) => {
      if (!accessToken || !selectedWishlistId) {
        return;
      }
      try {
        const updated = await api.updateItem(accessToken, selectedWishlistId, itemId, {
          name: editingItemName.trim(),
        });
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        setItemsByList(prev => ({
          ...prev,
          [selectedWishlistId]: (prev[selectedWishlistId] ?? []).map(i =>
            i.id === itemId ? updated : i,
          ),
        }));
        setEditingItemId(null);
        showToast({ text: 'Товар обновлен', kind: 'success' });
      } catch (err) {
        showToast({ text: parseApiError(err, 'Не удалось обновить товар'), kind: 'error' });
      }
    },
    [accessToken, editingItemName, selectedWishlistId, showToast],
  );

  const deleteItem = useCallback(
    (itemId: string) => {
      if (!accessToken || !selectedWishlistId) {
        return;
      }
      const currentItems = itemsByList[selectedWishlistId] ?? [];
      const snapshot = currentItems.find(item => item.id === itemId);
      const itemIndex = currentItems.findIndex(item => item.id === itemId);
      if (!snapshot) {
        return;
      }

      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      setItemsByList(prev => ({
        ...prev,
        [selectedWishlistId]: (prev[selectedWishlistId] ?? []).filter(item => item.id !== itemId),
      }));

      const pendingKey = `${selectedWishlistId}:${itemId}`;
      pendingItemDeletes.current[pendingKey] = setTimeout(() => {
        api.deleteItem(accessToken, selectedWishlistId, itemId).catch(err => {
          showToast({ text: parseApiError(err, 'Ошибка удаления'), kind: 'error' });
          setItemsByList(prev => {
            const nextItems = [...(prev[selectedWishlistId] ?? [])];
            nextItems.splice(Math.max(0, itemIndex), 0, snapshot);
            return { ...prev, [selectedWishlistId]: nextItems };
          });
        });
        delete pendingItemDeletes.current[pendingKey];
      }, 7000);

      showToast({
        text: 'Товар удалится через 7 секунд',
        durationMs: 7200,
        actionLabel: 'Отменить',
        onAction: () => {
          const pending = pendingItemDeletes.current[pendingKey];
          if (pending) {
            clearTimeout(pending);
            delete pendingItemDeletes.current[pendingKey];
          }
          LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
          setItemsByList(prev => {
            const nextItems = [...(prev[selectedWishlistId] ?? [])];
            nextItems.splice(Math.max(0, itemIndex), 0, snapshot);
            return { ...prev, [selectedWishlistId]: nextItems };
          });
        },
      });
    },
    [accessToken, itemsByList, selectedWishlistId, showToast],
  );

  const openPublic = useCallback(
    (wishlist: Wishlist) =>
      navigation.navigate('PublicWishlist', {
        slug: wishlist.share_slug ?? '',
        sourceTitle: wishlist.title,
        sourceDescription: wishlist.description ?? undefined,
      }),
    [navigation],
  );

  const shareWishlistCode = useCallback(
    async (slug: string, wishlistTitle: string) => {
      const message = `Вишлист "${wishlistTitle}". Код списка: ${slug}\nОткройте вкладку Public и введите этот код.`;
      try {
        await Share.share({ message });
      } catch {
        showToast({ text: 'Не удалось открыть окно шаринга', kind: 'error' });
      }
    },
    [showToast],
  );

  if (loading) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.centerPad}>
          <DashboardSkeleton />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        contentContainerStyle={styles.container}
        removeClippedSubviews
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.title}>Привет, {name || 'друг'}!</Text>
        <Text style={styles.subtitle}>Ваш Social WishList на iOS</Text>
        <View style={styles.metricsRow}>
          {metrics.map(metric => (
            <MetricCard
              key={metric.label}
              styles={styles}
              label={metric.label}
              value={metric.value}
            />
          ))}
        </View>
        <View style={styles.row}>
          <Pressable
            style={styles.smallBtn}
            onPress={() => {
              toggleTheme().catch(() => {
                // Ignore theme persistence errors.
              });
            }}
          >
            <Text style={styles.smallBtnText}>
              Тема: {mode === 'dark' ? 'темная' : 'светлая'}
            </Text>
          </Pressable>
        </View>
        {error ? (
          <ErrorState
            text={error}
            onRetry={() => {
              loadDashboard().catch(() => {
                // Error handled inside loadDashboard.
              });
            }}
          />
        ) : null}

        <View style={[styles.card, styles.sectionCard]}>
          <Text style={styles.sectionTitle}>Новый вишлист</Text>
          <TextInput
            style={styles.input}
            value={title}
            onChangeText={setTitle}
            placeholder="Название"
            placeholderTextColor={colors.textMuted}
          />
          <TextInput
            style={styles.input}
            value={description}
            onChangeText={setDescription}
            placeholder="Описание"
            placeholderTextColor={colors.textMuted}
          />
          <Pressable style={styles.btn} onPress={createWishlist}>
            <Text style={styles.btnText}>Создать список</Text>
          </Pressable>
        </View>

        <Text style={styles.sectionTitle}>Списки</Text>
        <View style={[styles.card, styles.sectionCard]}>
          {wishlists.length === 0 ? (
            <EmptyState
              title="Пока нет списков"
              description="Создайте первый вишлист, чтобы начать."
            />
          ) : (
            wishlists.map((item, index) => (
              <WishlistRow
                key={item.id}
                styles={styles}
                index={index}
                list={item}
                count={(itemsByList[item.id] ?? []).length}
                selected={selectedWishlistId === item.id}
                isEditing={editingWishlistId === item.id}
                editingTitle={editingWishlistTitle}
                editingDescription={editingWishlistDescription}
                onChangeEditingTitle={setEditingWishlistTitle}
                onChangeEditingDescription={setEditingWishlistDescription}
                onStartEdit={startEditWishlist}
                onSaveEdit={saveWishlistEdit}
                onCancelEdit={() => setEditingWishlistId(null)}
                onPress={setSelectedWishlistId}
                onDelete={deleteWishlist}
                onOpenPublic={openPublic}
                onShareCode={shareWishlistCode}
              />
            ))
          )}
        </View>

        <View style={[styles.card, styles.sectionCard]}>
          <Text style={styles.sectionTitle}>
            {selectedWishlist ? `Товары: ${selectedWishlist.title}` : 'Товары'}
          </Text>
          <TextInput
            style={styles.input}
            value={itemName}
            onChangeText={setItemName}
            placeholder="Название товара"
            placeholderTextColor={colors.textMuted}
          />
          <TextInput
            style={styles.input}
            value={itemPrice}
            onChangeText={setItemPrice}
            placeholder="Цена"
            placeholderTextColor={colors.textMuted}
            keyboardType="decimal-pad"
          />
          <TextInput
            style={styles.input}
            value={itemNotes}
            onChangeText={setItemNotes}
            placeholder="Заметка"
            placeholderTextColor={colors.textMuted}
          />
          <Pressable
            style={[
              styles.smallBtn,
              itemGroupFunding ? styles.smallBtnActive : null,
            ]}
            onPress={() => setItemGroupFunding(v => !v)}
          >
            <Text style={styles.smallBtnText}>
              Совместный сбор: {itemGroupFunding ? 'вкл' : 'выкл'}
            </Text>
          </Pressable>
          <Pressable style={styles.btn} onPress={createItem}>
            <Text style={styles.btnText}>Добавить товар</Text>
          </Pressable>
        </View>

        <Text style={styles.sectionTitle}>Элементы</Text>
        <View style={[styles.card, styles.sectionCard]}>
          {selectedItems.length === 0 ? (
            <EmptyState
              title="Пока нет товаров"
              description="Добавьте первый подарок, чтобы поделиться списком."
            />
          ) : (
            selectedItems.map((item, index) => (
              <ItemRow
                key={item.id}
                styles={styles}
                index={index}
                item={item}
                currency={selectedWishlist?.currency ?? ''}
                isEditing={editingItemId === item.id}
                editingName={editingItemName}
                onChangeEditingName={setEditingItemName}
                onStartEdit={startEditItem}
                onSaveEdit={saveItemEdit}
                onCancelEdit={() => setEditingItemId(null)}
                onDelete={deleteItem}
              />
            ))
          )}
        </View>

        <View style={[styles.card, styles.sectionCard]}>
          <Text style={styles.sectionTitle}>Активность</Text>
          {activity.length === 0 ? (
            <EmptyState
              title="Пока тихо"
              description="Новые резервы и вклады появятся здесь."
            />
          ) : (
            activity.map(entry => (
              <View key={entry.id} style={styles.activityRow}>
                <Text style={styles.activityText}>{entry.text}</Text>
                <Text style={styles.activityTime}>
                  {new Date(entry.at).toLocaleTimeString('ru-RU', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </Text>
              </View>
            ))
          )}
        </View>

        <Pressable
          style={[styles.btn, styles.logoutBtn]}
          onPress={() => {
            clearTokens().catch(() => {
              // Ignore storage cleanup errors during logout.
            });
          }}
        >
          <Text style={styles.btnText}>Выйти</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.bg },
    centerPad: { flex: 1, padding: 16, alignItems: 'stretch', justifyContent: 'center' },
    container: { paddingHorizontal: 14, paddingTop: 10, paddingBottom: 28, gap: 10 },
    title: { color: colors.text, fontSize: 26, fontWeight: '800' },
    subtitle: { color: colors.textMuted, fontSize: 14 },
    error: { color: colors.danger },
    metricsRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
    metricCard: {
      minWidth: 82,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 14,
      backgroundColor: glassAltBg(colors),
      paddingVertical: 11,
      paddingHorizontal: 10,
      alignItems: 'center',
      justifyContent: 'center',
      shadowColor: '#000',
      shadowOpacity: 0.12,
      shadowRadius: 10,
      shadowOffset: { width: 0, height: 6 },
      elevation: 2,
    },
    metricValue: { color: colors.text, fontWeight: '800', fontSize: 18 },
    metricLabel: { color: colors.textMuted, fontSize: 12, marginTop: 3 },
    sectionTitle: { color: colors.text, fontSize: 18, fontWeight: '700', marginBottom: 8 },
    card: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 16,
      padding: 12,
      backgroundColor: glassBg(colors),
      gap: 8,
      shadowColor: '#000',
      shadowOpacity: 0.12,
      shadowRadius: 12,
      shadowOffset: { width: 0, height: 8 },
      elevation: 3,
    },
    sectionCard: {
      borderRadius: 16,
      paddingVertical: 14,
      paddingHorizontal: 12,
    },
    input: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      color: colors.text,
      backgroundColor: glassAltBg(colors),
      paddingHorizontal: 12,
      paddingVertical: 10,
    },
    btn: {
      borderRadius: 12,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: 42,
    },
    btnText: { color: colors.text, fontWeight: '700' },
    listCard: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 14,
      backgroundColor: glassBg(colors),
      padding: 10,
      marginBottom: 8,
      shadowColor: '#000',
      shadowOpacity: 0.08,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 4 },
      elevation: 1,
    },
    listCardSelected: { borderColor: colors.secondary },
    cardPressed: { opacity: 0.86, transform: [{ scale: 0.99 }] },
    editWrap: { gap: 8 },
    listTitle: { color: colors.text, fontWeight: '700' },
    listMeta: { color: colors.textMuted, marginTop: 4 },
    listCode: { color: colors.secondary, marginTop: 4, fontSize: 12, fontWeight: '600' },
    row: { flexDirection: 'row', gap: 8, marginTop: 10, alignItems: 'center', flexWrap: 'wrap' },
    smallBtn: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 10,
      paddingHorizontal: 10,
      paddingVertical: 7,
      backgroundColor: glassAltBg(colors),
    },
    smallBtnActive: { backgroundColor: colors.secondary },
    smallBtnDanger: {
      borderWidth: 1,
      borderColor: colors.danger,
      borderRadius: 10,
      paddingHorizontal: 10,
      paddingVertical: 7,
      backgroundColor: modeDangerBg(colors),
    },
    smallBtnText: { color: colors.text, fontWeight: '600' },
    itemCardAnimated: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 14,
      backgroundColor: glassBg(colors),
      padding: 12,
      marginBottom: 10,
      shadowColor: '#000',
      shadowOpacity: 0.09,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 4 },
      elevation: 1,
    },
    itemName: { color: colors.text, fontWeight: '700', fontSize: 16 },
    itemMeta: { color: colors.textMuted, marginTop: 4 },
    itemStatus: { color: colors.success, fontWeight: '600' },
    activityRow: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 10,
      padding: 10,
      backgroundColor: glassAltBg(colors),
      marginBottom: 8,
      flexDirection: 'row',
      justifyContent: 'space-between',
      gap: 10,
    },
    activityText: { color: colors.text, flex: 1 },
    activityTime: { color: colors.textMuted, fontVariant: ['tabular-nums'] },
    logoutBtn: { backgroundColor: colors.cardAlt },
  });
}

function modeDangerBg(colors: ThemeColors) {
  return colors.bg === '#0b1020' ? '#2e1b28' : '#ffe8e8';
}

function glassBg(colors: ThemeColors) {
  return colors.bg === '#0b1020' ? 'rgba(20,31,58,0.58)' : 'rgba(255,255,255,0.74)';
}

function glassAltBg(colors: ThemeColors) {
  return colors.bg === '#0b1020' ? 'rgba(28,42,78,0.48)' : 'rgba(248,251,255,0.7)';
}
