import { Stack, useNavigation } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

import { AppIntegrations } from '@/components/app-integrations';
import { useSession } from '@/lib/auth';
import { MetadataProvider } from '@/lib/metadata';
import { TimerProvider } from '@/lib/timer';

/**
 * Options for the screens opened over the app (forms and pickers). They draw
 * their own <SheetHeader>, so the native header is hidden.
 *
 * iOS: a native form sheet with the given detents (native bar buttons don't
 * render in sheets, hence the custom header).
 *
 * Android: a full-screen dialog, Material's pattern for forms. A bottom sheet
 * there fights the Compose form inside it for vertical drags (so the form often
 * won't scroll), leaves the part below a partial detent unreachable, and isn't
 * moved above the keyboard when it's full height.
 */
function sheet(title: string, detents: number[]) {
  if (Platform.OS === 'android') {
    return {
      presentation: 'modal',
      animation: 'slide_from_bottom',
      title,
      headerShown: false,
    } as const;
  }
  return {
    presentation: 'formSheet',
    title,
    sheetAllowedDetents: detents,
    sheetGrabberVisible: true,
    headerShown: false,
  } as const;
}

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
          <Stack.Screen name="new-issue" options={sheet('New Issue', [1])} />
          <Stack.Screen name="edit-issue/[id]" options={sheet('Edit Issue', [0.75, 1])} />
          <Stack.Screen name="comment/[id]" options={sheet('Add Comment', [0.5, 1])} />
          <Stack.Screen name="watchers/[id]" options={sheet('Watchers', [0.75, 1])} />
          <Stack.Screen name="add-relation/[id]" options={sheet('Add Related Issue', [0.5, 1])} />
          <Stack.Screen name="accounts" options={sheet('Accounts', [0.5, 1])} />
          <Stack.Screen name="add-account" options={sheet('Add Account', [1])} />
          <Stack.Screen name="log-time" options={sheet('Log Time', [0.75, 1])} />
        </Stack>
      </TimerProvider>
    </MetadataProvider>
  );
}
