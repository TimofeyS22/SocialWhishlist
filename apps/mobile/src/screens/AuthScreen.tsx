import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { api, parseApiError } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { ThemeColors } from '../theme';

export function AuthScreen() {
  const { setTokens } = useAuth();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const onSubmit = useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      if (mode === 'register') {
        await api.register(email.trim(), password, displayName.trim());
      }
      const tokens = await api.login(email.trim(), password);
      await setTokens(tokens.access_token, tokens.refresh_token);
    } catch (err) {
      setError(parseApiError(err, 'Ошибка авторизации'));
    } finally {
      setLoading(false);
    }
  }, [displayName, email, mode, password, setTokens]);

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        <View style={styles.brandBadgeWrap}>
          <Text style={styles.brandBadge}>Social WishList</Text>
        </View>
        <Text style={styles.title}>
          {mode === 'login' ? 'Войти' : 'Создать аккаунт'}
        </Text>
        <Text style={styles.subtitle}>
          {mode === 'login'
            ? 'Войдите в ваш Social WishList.'
            : 'Создайте аккаунт для ваших вишлистов.'}
        </Text>

        {mode === 'register' ? (
          <TextInput
            style={styles.input}
            placeholder="Ваше имя"
            placeholderTextColor={colors.textMuted}
            value={displayName}
            onChangeText={setDisplayName}
          />
        ) : null}

        <TextInput
          style={styles.input}
          placeholder="Email"
          placeholderTextColor={colors.textMuted}
          value={email}
          autoCapitalize="none"
          keyboardType="email-address"
          onChangeText={setEmail}
        />
        <TextInput
          style={styles.input}
          placeholder="Пароль"
          placeholderTextColor={colors.textMuted}
          value={password}
          secureTextEntry
          onChangeText={setPassword}
        />

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Pressable
          style={[styles.button, loading ? styles.buttonDisabled : null]}
          onPress={onSubmit}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color={colors.text} />
          ) : (
            <Text style={styles.buttonText}>
              {mode === 'login' ? 'Войти' : 'Зарегистрироваться'}
            </Text>
          )}
        </Pressable>

        <Pressable
          onPress={() => {
            setMode(mode === 'login' ? 'register' : 'login');
            setError(null);
          }}
        >
          <Text style={styles.toggle}>
            {mode === 'login'
              ? 'Нет аккаунта? Зарегистрироваться'
              : 'Уже есть аккаунт? Войти'}
          </Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.bg },
    container: {
      flex: 1,
      justifyContent: 'center',
      paddingHorizontal: 18,
      gap: 10,
    },
    brandBadgeWrap: { alignItems: 'flex-start', marginBottom: 2 },
    brandBadge: {
      color: colors.primary,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.cardAlt,
      borderRadius: 999,
      paddingHorizontal: 10,
      paddingVertical: 4,
      overflow: 'hidden',
      fontWeight: '700',
      fontSize: 12,
    },
    title: { color: colors.text, fontSize: 28, fontWeight: '700' },
    subtitle: { color: colors.textMuted, marginBottom: 12 },
    input: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 14,
      paddingHorizontal: 14,
      paddingVertical: 12,
      color: colors.text,
      backgroundColor: glassBg(colors),
    },
    error: { color: colors.danger, marginTop: 4 },
    button: {
      borderRadius: 14,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: 46,
      marginTop: 8,
    },
    buttonDisabled: { opacity: 0.7 },
    buttonText: { color: colors.text, fontWeight: '700' },
    toggle: { color: colors.secondary, textAlign: 'center', marginTop: 12 },
  });
}

function glassBg(colors: ThemeColors) {
  return colors.bg === '#0b1020' ? 'rgba(20,31,58,0.58)' : 'rgba(255,255,255,0.74)';
}
