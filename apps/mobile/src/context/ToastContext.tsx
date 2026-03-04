import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from './ThemeContext';

type ToastKind = 'info' | 'success' | 'error';

type ToastOptions = {
  text: string;
  kind?: ToastKind;
  durationMs?: number;
  actionLabel?: string;
  onAction?: () => void;
};

type ToastItem = ToastOptions & { id: string };

type ToastContextValue = {
  showToast: (options: ToastOptions) => void;
  dismissToast: (id: string) => void;
};

const ToastContext = createContext<ToastContextValue | null>(null);

function kindColor(kind: ToastKind, colors: ReturnType<typeof useTheme>['colors']) {
  if (kind === 'success') {
    return colors.success;
  }
  if (kind === 'error') {
    return colors.danger;
  }
  return colors.secondary;
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const { colors } = useTheme();
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  const dismissToast = useCallback((id: string) => {
    if (timers.current[id]) {
      clearTimeout(timers.current[id]);
      delete timers.current[id];
    }
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  const showToast = useCallback(
    (options: ToastOptions) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const item: ToastItem = {
        id,
        kind: 'info',
        durationMs: 3500,
        ...options,
      };
      setToasts(prev => [item, ...prev.slice(0, 3)]);
      timers.current[id] = setTimeout(() => dismissToast(id), item.durationMs);
    },
    [dismissToast],
  );

  const value = useMemo(() => ({ showToast, dismissToast }), [showToast, dismissToast]);
  const styles = useMemo(
    () =>
      StyleSheet.create({
        viewport: {
          position: 'absolute',
          top: 56,
          right: 10,
          left: 10,
          gap: 8,
          zIndex: 1000,
          pointerEvents: 'box-none',
        },
        toast: {
          borderWidth: 1,
          borderRadius: 12,
          backgroundColor: colors.card,
          borderColor: colors.border,
          paddingHorizontal: 12,
          paddingVertical: 10,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
        },
        text: { color: colors.text, flex: 1, fontWeight: '600' },
        action: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 },
        actionText: { color: colors.text, fontWeight: '700' },
      }),
    [colors],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <View pointerEvents="box-none" style={styles.viewport}>
        {toasts.map(toast => (
          <ToastCard
            key={toast.id}
            style={[styles.toast, { borderColor: kindColor(toast.kind ?? 'info', colors) }]}
          >
            <Text style={styles.text}>{toast.text}</Text>
            {toast.actionLabel && toast.onAction ? (
              <Pressable
                onPress={() => {
                  toast.onAction?.();
                  dismissToast(toast.id);
                }}
                style={styles.action}
              >
                <Text style={styles.actionText}>{toast.actionLabel}</Text>
              </Pressable>
            ) : (
              <Pressable onPress={() => dismissToast(toast.id)} style={styles.action}>
                <Text style={styles.actionText}>OK</Text>
              </Pressable>
            )}
          </ToastCard>
        ))}
      </View>
    </ToastContext.Provider>
  );
}

function ToastCard({
  children,
  style,
}: {
  children: React.ReactNode;
  style: object;
}) {
  const scale = useRef(new Animated.Value(0.88)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  React.useEffect(() => {
    Animated.parallel([
      Animated.spring(scale, {
        toValue: 1,
        bounciness: 11,
        speed: 18,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: 190,
        useNativeDriver: true,
      }),
    ]).start();
  }, [opacity, scale]);

  return (
    <Animated.View style={[style, { opacity, transform: [{ scale }] }]}>
      {children}
    </Animated.View>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used inside ToastProvider');
  }
  return context;
}
