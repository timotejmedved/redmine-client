import { Stack, useNavigation } from 'expo-router';
import { useEffect, useState } from 'react';

import { AppIntegrations } from '@/components/app-integrations';
import { useSession } from '@/lib/auth';
import { MetadataProvider } from '@/lib/metadata';
import { TimerProvider } from '@/lib/timer';

export default function AppLayout() {
  const { accountId } = useSession();
  const navigation = useNavigation();
  // The account these screens were opened for.
  const [openedFor, setOpenedFor] = useState(accountId);
  const switched = openedFor !== accountId;

  // After switching accounts, start every screen over: open issues, sheets, tab
  // history and loaded lists all belong to the old account. Replacing this route
  // with a new one (no key, no nested state) mounts the whole signed-in tree again.
  useEffect(() => {
    if (!switched) return;
    const state = navigation.getState();
    if (state) {
      // Expo Router only accepts a complete state in a reset: keep the navigator's own
      // fields (key, routeNames, routeKeySeq) and replace its routes.
      navigation.reset({
        ...state,
        index: 0,
        routes: [{ name: '(app)' }],
        stale: false,
      } as unknown as Parameters<typeof navigation.reset>[0]);
    }
    // Should the reset leave this route in place, show the new account rather than nothing.
    const fallback = setTimeout(() => setOpenedFor(accountId), 1000);
    return () => clearTimeout(fallback);
  }, [switched, navigation, accountId]);

  // Nothing of the old account's screens renders with the new account's session.
  if (switched) return null;

  return (
    <MetadataProvider>
      <TimerProvider>
        <AppIntegrations />
        <Stack>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen
            name="new-issue"
            options={{
              presentation: 'formSheet',
              title: 'New Issue',
              sheetAllowedDetents: [1],
              sheetGrabberVisible: true,
              // Sheets draw their own <SheetHeader>: native bar buttons don't render in them.
              headerShown: false,
            }}
          />
          <Stack.Screen
            name="edit-issue/[id]"
            options={{
              presentation: 'formSheet',
              title: 'Edit Issue',
              sheetAllowedDetents: [0.75, 1],
              sheetGrabberVisible: true,
              // Sheets draw their own <SheetHeader>: native bar buttons don't render in them.
              headerShown: false,
            }}
          />
          <Stack.Screen
            name="comment/[id]"
            options={{
              presentation: 'formSheet',
              title: 'Add Comment',
              sheetAllowedDetents: [0.5, 1],
              sheetGrabberVisible: true,
              // Sheets draw their own <SheetHeader>: native bar buttons don't render in them.
              headerShown: false,
            }}
          />
          <Stack.Screen
            name="watchers/[id]"
            options={{
              presentation: 'formSheet',
              title: 'Watchers',
              sheetAllowedDetents: [0.75, 1],
              sheetGrabberVisible: true,
              // Sheets draw their own <SheetHeader>: native bar buttons don't render in them.
              headerShown: false,
            }}
          />
          <Stack.Screen
            name="add-relation/[id]"
            options={{
              presentation: 'formSheet',
              title: 'Add Related Issue',
              sheetAllowedDetents: [0.5, 1],
              sheetGrabberVisible: true,
              // Sheets draw their own <SheetHeader>: native bar buttons don't render in them.
              headerShown: false,
            }}
          />
          <Stack.Screen
            name="accounts"
            options={{
              presentation: 'formSheet',
              title: 'Accounts',
              sheetAllowedDetents: [0.5, 1],
              sheetGrabberVisible: true,
              // Sheets draw their own <SheetHeader>: native bar buttons don't render in them.
              headerShown: false,
            }}
          />
          <Stack.Screen
            name="add-account"
            options={{
              presentation: 'formSheet',
              title: 'Add Account',
              sheetAllowedDetents: [1],
              sheetGrabberVisible: true,
              // Sheets draw their own <SheetHeader>: native bar buttons don't render in them.
              headerShown: false,
            }}
          />
          <Stack.Screen
            name="log-time"
            options={{
              presentation: 'formSheet',
              title: 'Log Time',
              sheetAllowedDetents: [0.75, 1],
              sheetGrabberVisible: true,
              // Sheets draw their own <SheetHeader>: native bar buttons don't render in them.
              headerShown: false,
            }}
          />
        </Stack>
      </TimerProvider>
    </MetadataProvider>
  );
}
