import { Stack } from 'expo-router';

import { MetadataProvider } from '@/lib/metadata';

export default function AppLayout() {
  return (
    <MetadataProvider>
      <Stack>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen
          name="new-issue"
          options={{ presentation: 'modal', title: 'New Issue' }}
        />
        <Stack.Screen
          name="edit-issue/[id]"
          options={{ presentation: 'modal', title: 'Edit Issue' }}
        />
        <Stack.Screen
          name="comment/[id]"
          options={{
            presentation: 'formSheet',
            title: 'Add Comment',
            sheetAllowedDetents: [0.5, 1],
            sheetGrabberVisible: true,
          }}
        />
      </Stack>
    </MetadataProvider>
  );
}
