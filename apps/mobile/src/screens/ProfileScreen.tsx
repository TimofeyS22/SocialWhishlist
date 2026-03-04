import React, { useMemo } from 'react';
import { Pressable, SafeAreaView, StyleSheet, Text, View } from 'react-native';

import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { ThemeColors } from '../theme';

export function ProfileScreen() {
  const { clearTokens } = useAuth();
  const { colors, mode, toggleTheme } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        <Text style={styles.title}>Профиль</Text>
        <Text style={styles.subtitle}>Настройки внешнего вида и выхода</Text>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Тема</Text>
          <Pressable
            style={styles.secondaryBtn}
            onPress={() => {
              toggleTheme().catch(() => {
                // Ignore persistence errors.
              });
            }}
          >
            <Text style={styles.secondaryBtnText}>
              Сейчас: {mode === 'dark' ? 'Темная' : 'Светлая'}
            </Text>
          </Pressable>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Аккаунт</Text>
          <Pressable
            style={styles.dangerBtn}
            onPress={() => {
              clearTokens().catch(() => {
                // Ignore cleanup errors during logout.
              });
            }}
          >
            <Text style={styles.dangerBtnText}>Выйти</Text>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.bg },
    container: { flex: 1, paddingHorizontal: 14, paddingTop: 10, gap: 10 },
    title: { color: colors.text, fontSize: 26, fontWeight: '800' },
    subtitle: { color: colors.textMuted },
    card: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 16,
      paddingHorizontal: 12,
      paddingVertical: 12,
      backgroundColor: glassBg(colors),
      gap: 8,
      shadowColor: '#000',
      shadowOpacity: 0.14,
      shadowRadius: 14,
      shadowOffset: { width: 0, height: 9 },
      elevation: 4,
    },
    cardTitle: { color: colors.text, fontSize: 16, fontWeight: '700' },
    secondaryBtn: {
      minHeight: 42,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: glassAltBg(colors),
    },
    secondaryBtnText: { color: colors.text, fontWeight: '700' },
    dangerBtn: {
      minHeight: 42,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.danger,
    },
    dangerBtnText: { color: '#fff', fontWeight: '800' },
  });
}

function glassBg(colors: ThemeColors) {
  return colors.bg === '#0b1020' ? 'rgba(20,31,58,0.58)' : 'rgba(255,255,255,0.74)';
}

function glassAltBg(colors: ThemeColors) {
  return colors.bg === '#0b1020' ? 'rgba(28,42,78,0.48)' : 'rgba(248,251,255,0.7)';
}
