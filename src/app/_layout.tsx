import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { useColorScheme } from 'react-native';

import { AuthProvider, useAuth } from '@/lib/auth';
// Defines the background update task; it must exist before anything mounts.
import '@/lib/issue-updates';

void SplashScreen.preventAutoHideAsync();

const legalScreenOptions = { headerShown: true, headerBackButtonDisplayMode: 'minimal' } as const;

export default function RootLayout() {
  const colorScheme = useColorScheme();
  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      {/* Dark icons in light mode: Android otherwise leaves them white on white. */}
      <StatusBar style="auto" />
      <AuthProvider>
        <RootNavigator />
      </AuthProvider>
    </ThemeProvider>
  );
}

function RootNavigator() {
  const { session, isLoading } = useAuth();

  useEffect(() => {
    if (!isLoading) void SplashScreen.hideAsync();
  }, [isLoading]);

  // Keep the splash screen up while the saved session is restored.
  if (isLoading) return null;

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={!!session}>
        <Stack.Screen name="(app)" />
      </Stack.Protected>
      <Stack.Protected guard={!session}>
        <Stack.Screen name="sign-in" options={{ headerShown: true }} />
      </Stack.Protected>
      {/* Reachable signed in (Account → Legal) and signed out (sign-in screen). */}
      <Stack.Screen name="legal/privacy" options={legalScreenOptions} />
      <Stack.Screen name="legal/terms" options={legalScreenOptions} />
      <Stack.Screen name="legal/notice" options={legalScreenOptions} />
      <Stack.Screen name="legal/licenses" options={legalScreenOptions} />
    </Stack>
  );
}
