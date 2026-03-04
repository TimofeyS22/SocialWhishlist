import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Animated,
  LayoutAnimation,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { NativeStackScreenProps } from '@react-navigation/native-stack';

import { StaggerAppear } from '../components/stagger-appear';
import { EmptyState, ErrorState, PublicWishlistSkeleton } from '../components/state-blocks';
import { api, parseApiError } from '../lib/api';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { WS_URL } from '../lib/config';
import { ThemeColors } from '../theme';
import { PublicWishlist, RealtimeEvent, WishItem } from '../types';
import { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'PublicWishlist'>;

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

export function PublicWishlistScreen({ route }: Props) {
  const { slug, sourceTitle, sourceDescription } = route.params;
  const { colors } = useTheme();
  const { showToast } = useToast();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [wishlist, setWishlist] = useState<PublicWishlist | null>(null);
  const [guestAlias, setGuestAlias] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const heroOpacity = useState(() => new Animated.Value(0))[0];
  const heroScale = useState(() => new Animated.Value(0.94))[0];
  const heroTranslateY = useState(() => new Animated.Value(16))[0];

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.getPublicWishlist(slug);
      setWishlist(data);
      setError(null);
    } catch (err) {
      setError(parseApiError(err, 'Не удалось загрузить список'));
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    load().catch(() => {
      // Error is already handled in load().
    });
  }, [load]);

  useEffect(() => {
    Animated.parallel([
      Animated.timing(heroOpacity, {
        toValue: 1,
        duration: 240,
        useNativeDriver: true,
      }),
      Animated.spring(heroScale, {
        toValue: 1,
        speed: 16,
        bounciness: 8,
        useNativeDriver: true,
      }),
      Animated.spring(heroTranslateY, {
        toValue: 0,
        speed: 16,
        bounciness: 7,
        useNativeDriver: true,
      }),
    ]).start();
  }, [heroOpacity, heroScale, heroTranslateY]);

  useEffect(() => {
    if (!wishlist?.id) {
      return;
    }
    const ws = new WebSocket(`${WS_URL}/ws/wishlist/${wishlist.id}`);
    ws.onmessage = event => {
      try {
        const parsed = JSON.parse(event.data) as RealtimeEvent;
        if (parsed.type === 'wishlist_deleted') {
          setWishlist(null);
          setError('Этот вишлист был удален владельцем.');
          return;
        }
        setWishlist(prev => {
          if (!prev) {
            return prev;
          }
          return {
            ...prev,
            items: prev.items.map(item => applyRealtime(item, parsed)),
          };
        });
      } catch {
        // Ignore malformed payload.
      }
    };
    return () => ws.close();
  }, [wishlist?.id]);

  const reserve = useCallback(
    async (itemId: string) => {
      if (!guestAlias.trim()) {
        showToast({ text: 'Перед резервом укажите ваше имя.', kind: 'error' });
        return;
      }
      try {
        await api.reserveItem(slug, itemId, guestAlias.trim());
        await load();
        showToast({ text: 'Подарок зарезервирован', kind: 'success' });
      } catch (err) {
        showToast({ text: parseApiError(err, 'Не удалось зарезервировать'), kind: 'error' });
      }
    },
    [guestAlias, load, showToast, slug],
  );

  const contribute = useCallback(
    async (item: WishItem) => {
      if (!guestAlias.trim()) {
        showToast({ text: 'Перед вкладом укажите ваше имя.', kind: 'error' });
        return;
      }
      const remaining = Math.max(
        1,
        Number(item.target_price) - Number(item.funded_amount),
      );
      try {
        await api.contribute(slug, item.id, guestAlias.trim(), remaining);
        await load();
        showToast({ text: 'Вклад успешно добавлен', kind: 'success' });
      } catch (err) {
        showToast({ text: parseApiError(err, 'Не удалось внести вклад'), kind: 'error' });
      }
    },
    [guestAlias, load, showToast, slug],
  );

  const items = useMemo(() => wishlist?.items ?? [], [wishlist?.items]);

  if (loading) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.centerPad}>
          <PublicWishlistSkeleton />
        </View>
      </SafeAreaView>
    );
  }

  if (error && !wishlist) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.centerPad}>
          <ErrorState
            text={error}
            onRetry={() => {
              load().catch(() => {
                // Error handled inside load().
              });
            }}
          />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        <Animated.View
          style={[
            styles.heroCard,
            {
              opacity: heroOpacity,
              transform: [{ scale: heroScale }, { translateY: heroTranslateY }],
            },
          ]}
        >
          <Text style={styles.title}>
            {wishlist?.title ?? sourceTitle ?? 'Публичный вишлист'}
          </Text>
          <Text style={styles.subtitle}>
            {wishlist?.description ?? sourceDescription ?? 'Список подарков.'}
          </Text>
          <TextInput
            value={guestAlias}
            onChangeText={setGuestAlias}
            placeholder="Ваше имя / ник"
            placeholderTextColor={colors.textMuted}
            style={styles.input}
          />
        </Animated.View>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <FlashList
          data={items}
          keyExtractor={item => item.id}
          contentContainerStyle={styles.listContent}
          renderItem={({ item, index }) => (
            <StaggerAppear index={index}>
              <Pressable
                style={({ pressed }) => [styles.card, pressed ? styles.cardPressed : null]}
                onPress={() =>
                  LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut)
                }
              >
                <Text style={styles.itemName}>{item.name}</Text>
                <Text style={styles.itemMeta}>
                  Цель: {item.target_price} {wishlist?.currency} · Собрано:{' '}
                  {item.funded_amount} ({item.funding_progress_percent}%)
                </Text>
                <View style={styles.row}>
                  <Pressable style={styles.secondaryBtn} onPress={() => reserve(item.id)}>
                    <Text style={styles.secondaryBtnText}>
                      {item.is_reserved ? 'Зарезервирован' : 'Резерв'}
                    </Text>
                  </Pressable>
                  {item.allow_group_funding ? (
                    <Pressable style={styles.secondaryBtn} onPress={() => contribute(item)}>
                      <Text style={styles.secondaryBtnText}>Внести вклад</Text>
                    </Pressable>
                  ) : null}
                </View>
              </Pressable>
            </StaggerAppear>
          )}
          ListEmptyComponent={
            <EmptyState
              title="Пока нет подарков"
              description="В этом списке пока ничего не добавлено."
            />
          }
        />
      </View>
    </SafeAreaView>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.bg },
    container: { flex: 1, paddingHorizontal: 14, paddingTop: 10, gap: 10 },
    centerPad: { flex: 1, padding: 16, alignItems: 'stretch', justifyContent: 'center' },
    heroCard: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 16,
      paddingHorizontal: 12,
      paddingVertical: 12,
      backgroundColor: glassBg(colors),
      gap: 8,
      shadowColor: '#000',
      shadowOpacity: 0.16,
      shadowRadius: 16,
      shadowOffset: { width: 0, height: 10 },
      elevation: 4,
    },
    title: { color: colors.text, fontSize: 24, fontWeight: '800' },
    subtitle: { color: colors.textMuted, marginBottom: 8 },
    input: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      color: colors.text,
      backgroundColor: colors.card,
      paddingHorizontal: 12,
      paddingVertical: 10,
    },
    error: { color: colors.danger, marginBottom: 6 },
    card: {
      backgroundColor: colors.card,
      borderColor: colors.border,
      borderWidth: 1,
      borderRadius: 14,
      padding: 12,
      marginBottom: 10,
      overflow: 'hidden',
      shadowColor: '#000',
      shadowOpacity: 0.08,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 5 },
      elevation: 2,
    },
    cardPressed: { opacity: 0.9, transform: [{ scale: 0.99 }] },
    itemName: { color: colors.text, fontWeight: '700', fontSize: 16 },
    itemMeta: { color: colors.textMuted, marginTop: 4, marginBottom: 10 },
    row: { flexDirection: 'row', gap: 8 },
    listContent: { paddingBottom: 24 },
    secondaryBtn: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 10,
      paddingHorizontal: 12,
      paddingVertical: 8,
      backgroundColor: glassAltBg(colors),
    },
    secondaryBtnText: { color: colors.text, fontWeight: '600' },
  });
}

function glassBg(colors: ThemeColors) {
  return colors.bg === '#0b1020' ? 'rgba(19,29,55,0.58)' : 'rgba(255,255,255,0.74)';
}

function glassAltBg(colors: ThemeColors) {
  return colors.bg === '#0b1020' ? 'rgba(23,35,68,0.5)' : 'rgba(250,252,255,0.68)';
}
