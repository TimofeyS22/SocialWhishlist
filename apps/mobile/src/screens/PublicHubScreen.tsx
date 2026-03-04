import React, { useMemo, useState } from 'react';
import { Pressable, SafeAreaView, StyleSheet, Text, TextInput, View } from 'react-native';

import { useTheme } from '../context/ThemeContext';
import { ThemeColors } from '../theme';

type Props = { navigation: any };

export function PublicHubScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [slug, setSlug] = useState('');
  const [error, setError] = useState<string | null>(null);

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        <View style={styles.heroCard}>
          <Text style={styles.title}>Публичный вишлист</Text>
          <Text style={styles.subtitle}>
            Вставьте slug из ссылки вида `/s/your-slug` и откройте список гостя.
          </Text>
          <TextInput
            style={styles.input}
            value={slug}
            onChangeText={value => {
              setSlug(value);
              setError(null);
            }}
            placeholder="Например: abc123"
            placeholderTextColor={colors.textMuted}
            autoCapitalize="none"
          />
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <Pressable
            style={styles.primaryBtn}
            onPress={() => {
              const trimmed = slug.trim();
              if (!trimmed) {
                setError('Введите slug');
                return;
              }
              navigation.navigate('PublicWishlist', { slug: trimmed });
            }}
          >
            <Text style={styles.primaryBtnText}>Открыть список</Text>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.bg },
    container: { flex: 1, paddingHorizontal: 14, paddingTop: 10 },
    heroCard: {
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: glassBg(colors),
      borderRadius: 18,
      paddingHorizontal: 14,
      paddingVertical: 14,
      gap: 10,
      shadowColor: '#000',
      shadowOpacity: 0.14,
      shadowRadius: 14,
      shadowOffset: { width: 0, height: 9 },
      elevation: 4,
    },
    title: { color: colors.text, fontSize: 24, fontWeight: '800' },
    subtitle: { color: colors.textMuted, lineHeight: 20 },
    input: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      color: colors.text,
      backgroundColor: glassAltBg(colors),
      paddingHorizontal: 12,
      paddingVertical: 11,
    },
    error: { color: colors.danger },
    primaryBtn: {
      minHeight: 44,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.primary,
    },
    primaryBtnText: { color: colors.text, fontWeight: '800' },
  });
}

function glassBg(colors: ThemeColors) {
  return colors.bg === '#0b1020' ? 'rgba(20,31,58,0.58)' : 'rgba(255,255,255,0.74)';
}

function glassAltBg(colors: ThemeColors) {
  return colors.bg === '#0b1020' ? 'rgba(28,42,78,0.48)' : 'rgba(248,251,255,0.7)';
}
