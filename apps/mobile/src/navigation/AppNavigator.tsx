import React, { useMemo } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { NavigationContainer, DefaultTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';

import { useAuth } from '../context/AuthContext';
import { AuthScreen } from '../screens/AuthScreen';
import { DashboardScreen } from '../screens/DashboardScreen';
import { PublicWishlistScreen } from '../screens/PublicWishlistScreen';
import { MainTabParamList, RootStackParamList } from './types';
import { useTheme } from '../context/ThemeContext';
import { PublicHubScreen } from '../screens/PublicHubScreen';
import { ProfileScreen } from '../screens/ProfileScreen';

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<MainTabParamList>();
const BRAND_MOTION = {
  baseAnimation: 'fade_from_bottom' as const,
  authAnimation: 'fade' as const,
};

function TabIcon({
  routeName,
  color,
}: {
  routeName: keyof MainTabParamList;
  color: string;
}) {
  if (routeName === 'Dashboard') {
    return (
      <View style={tabStyles.wrap}>
        <View style={[tabStyles.homeRoofLeft, { borderColor: color }]} />
        <View style={[tabStyles.homeRoofRight, { borderColor: color }]} />
        <View style={[tabStyles.homeBody, { borderColor: color }]} />
      </View>
    );
  }
  if (routeName === 'Public') {
    return (
      <View style={tabStyles.wrap}>
        <View style={[tabStyles.globeRing, { borderColor: color }]} />
        <View style={[tabStyles.globeMeridian, { borderColor: color }]} />
        <View style={[tabStyles.globeParallel, { borderColor: color }]} />
      </View>
    );
  }
  return (
    <View style={tabStyles.wrap}>
      <View style={[tabStyles.profileHead, { borderColor: color }]} />
      <View style={[tabStyles.profileBody, { borderColor: color }]} />
    </View>
  );
}

function MainTabs() {
  const { colors } = useTheme();
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: {
          backgroundColor: colors.card,
          borderTopColor: colors.border,
          borderTopWidth: StyleSheet.hairlineWidth,
          height: 64,
          paddingBottom: 8,
          paddingTop: 6,
        },
        tabBarLabelStyle: {
          fontSize: 12,
          fontWeight: '700',
        },
        tabBarIcon: ({ color }) => (
          <TabIcon routeName={route.name as keyof MainTabParamList} color={color} />
        ),
      })}
    >
      <Tab.Screen name="Dashboard" component={DashboardScreen} options={{ title: 'Dashboard' }} />
      <Tab.Screen name="Public" component={PublicHubScreen} options={{ title: 'Public' }} />
      <Tab.Screen name="Profile" component={ProfileScreen} options={{ title: 'Profile' }} />
    </Tab.Navigator>
  );
}

export function AppNavigator() {
  const { accessToken, loading } = useAuth();
  const { colors } = useTheme();
  const navTheme = useMemo(
    () => ({
      ...DefaultTheme,
      colors: {
        ...DefaultTheme.colors,
        background: colors.bg,
        card: colors.card,
        text: colors.text,
        border: colors.border,
        primary: colors.primary,
      },
    }),
    [colors],
  );

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={colors.secondary} />
      </View>
    );
  }

  return (
    <NavigationContainer theme={navTheme}>
      <Stack.Navigator
        screenOptions={({ route }) => ({
          headerStyle: { backgroundColor: colors.card },
          headerTintColor: colors.text,
          contentStyle: { backgroundColor: colors.bg },
          animation:
            route.name === 'Auth' ? BRAND_MOTION.authAnimation : BRAND_MOTION.baseAnimation,
        })}
      >
        {accessToken ? (
          <>
            <Stack.Screen
              name="MainTabs"
              component={MainTabs}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="PublicWishlist"
              component={PublicWishlistScreen}
              options={{ title: 'Публичный список' }}
            />
          </>
        ) : (
          <Stack.Screen
            name="Auth"
            component={AuthScreen}
            options={{ headerShown: false }}
          />
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});

const tabStyles = StyleSheet.create({
  wrap: { width: 22, height: 22, alignItems: 'center', justifyContent: 'center' },
  homeBody: {
    width: 12,
    height: 10,
    borderWidth: 1.8,
    borderRadius: 2,
    marginTop: 5,
  },
  homeRoofLeft: {
    position: 'absolute',
    width: 8,
    height: 8,
    borderLeftWidth: 1.8,
    borderTopWidth: 1.8,
    transform: [{ rotate: '45deg' }],
    left: 4,
    top: 1,
  },
  homeRoofRight: {
    position: 'absolute',
    width: 8,
    height: 8,
    borderRightWidth: 1.8,
    borderTopWidth: 1.8,
    transform: [{ rotate: '-45deg' }],
    right: 4,
    top: 1,
  },
  globeRing: {
    width: 15,
    height: 15,
    borderWidth: 1.8,
    borderRadius: 999,
  },
  globeMeridian: {
    position: 'absolute',
    width: 6,
    height: 15,
    borderWidth: 1.4,
    borderRadius: 999,
  },
  globeParallel: {
    position: 'absolute',
    width: 13,
    borderTopWidth: 1.4,
  },
  profileHead: {
    width: 7,
    height: 7,
    borderWidth: 1.8,
    borderRadius: 999,
    marginBottom: 1,
  },
  profileBody: {
    width: 13,
    height: 8,
    borderWidth: 1.8,
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
    borderBottomLeftRadius: 3,
    borderBottomRightRadius: 3,
  },
});
