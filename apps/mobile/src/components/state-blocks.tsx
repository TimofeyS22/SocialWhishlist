import React, { useMemo } from 'react';
import {
  ActivityIndicator,
  Animated,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { useTheme } from '../context/ThemeContext';
import { ThemeColors } from '../theme';

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    wrap: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 14,
      backgroundColor: colors.card,
      padding: 14,
      gap: 8,
      alignItems: 'center',
      justifyContent: 'center',
    },
    title: { color: colors.text, fontSize: 17, fontWeight: '700', textAlign: 'center' },
    subtitle: { color: colors.textMuted, textAlign: 'center' },
    retry: {
      marginTop: 4,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 10,
      paddingHorizontal: 12,
      paddingVertical: 8,
      backgroundColor: colors.cardAlt,
    },
    retryText: { color: colors.text, fontWeight: '600' },
    skeletonLine: { borderRadius: 10, backgroundColor: colors.cardAlt },
    dashboardWrap: { gap: 10 },
    dashboardMetricsRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
    metricSkeletonCard: { width: 86, paddingVertical: 10 },
    publicWrap: { gap: 10 },
  });
}

export function LoadingState({ text = 'Загрузка...' }: { text?: string }) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  return (
    <View style={styles.wrap}>
      <ActivityIndicator color={colors.secondary} />
      <Text style={styles.subtitle}>{text}</Text>
    </View>
  );
}

export function EmptyState({
  title,
  description,
}: {
  title: string;
  description?: string;
}) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>{title}</Text>
      {description ? <Text style={styles.subtitle}>{description}</Text> : null}
    </View>
  );
}

export function ErrorState({
  text,
  onRetry,
}: {
  text: string;
  onRetry?: () => void;
}) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>Ошибка</Text>
      <Text style={styles.subtitle}>{text}</Text>
      {onRetry ? (
        <Pressable style={styles.retry} onPress={onRetry}>
          <Text style={styles.retryText}>Повторить</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function SkeletonLine({
  width,
  height = 12,
}: {
  width: number | `${number}%`;
  height?: number;
}) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const pulse = React.useRef(new Animated.Value(0.55)).current;

  React.useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 680, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.55, duration: 680, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  return (
    <Animated.View
      style={{
        width,
        height,
        ...styles.skeletonLine,
        opacity: pulse,
      }}
    />
  );
}

export function DashboardSkeleton() {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  return (
    <View style={styles.dashboardWrap}>
      <View style={styles.wrap}>
        <SkeletonLine width="52%" height={20} />
        <SkeletonLine width="72%" />
      </View>
      <View style={styles.dashboardMetricsRow}>
        {Array.from({ length: 4 }).map((_, index) => (
          <View key={index.toString()} style={[styles.wrap, styles.metricSkeletonCard]}>
            <SkeletonLine width={30} height={18} />
            <SkeletonLine width={50} />
          </View>
        ))}
      </View>
      <View style={styles.wrap}>
        <SkeletonLine width="35%" height={16} />
        <SkeletonLine width="100%" height={40} />
        <SkeletonLine width="100%" height={40} />
      </View>
      <View style={styles.wrap}>
        <SkeletonLine width="45%" height={16} />
        <SkeletonLine width="100%" height={88} />
        <SkeletonLine width="100%" height={88} />
      </View>
    </View>
  );
}

export function PublicWishlistSkeleton() {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  return (
    <View style={styles.publicWrap}>
      <View style={styles.wrap}>
        <SkeletonLine width="60%" height={20} />
        <SkeletonLine width="84%" />
        <SkeletonLine width="100%" height={40} />
      </View>
      {Array.from({ length: 3 }).map((_, index) => (
        <View key={index.toString()} style={styles.wrap}>
          <SkeletonLine width="44%" height={16} />
          <SkeletonLine width="88%" />
          <SkeletonLine width="100%" height={36} />
        </View>
      ))}
    </View>
  );
}
