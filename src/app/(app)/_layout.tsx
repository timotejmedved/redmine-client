import { Stack } from 'expo-router';

import { AppIntegrations } from '@/components/app-integrations';
import { useNotificationTaps } from '@/hooks/use-notification-taps';
import { useSession } from '@/lib/auth';
import { MetadataProvider } from '@/lib/metadata';
import { TimerProvider } from '@/lib/timer';

export default function AppLayout() {
  const { baseUrl } = useSession();
  useNotificationTaps(baseUrl);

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
