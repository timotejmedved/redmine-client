import { FieldGroup, Host, TextInput } from '@expo/ui';
import * as Haptics from 'expo-haptics';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';

import { ToolbarButton } from '@/components/toolbar';
import { useSession } from '@/lib/auth';
import { notifyIssuesChanged } from '@/lib/events';

export default function CommentScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const issueId = Number(id);
  const { client } = useSession();
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);

  async function send() {
    const notes = text.trim();
    if (!notes || sending) return;
    setSending(true);
    try {
      await client.updateIssue(issueId, { notes });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      notifyIssuesChanged(issueId);
      router.back();
    } catch (error) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert('Could Not Send', (error as Error).message);
      setSending(false);
    }
  }

  return (
    <>
      <Stack.Title>{`Comment on #${issueId}`}</Stack.Title>
      <Stack.Toolbar placement="left">
        <ToolbarButton sf="xmark" label="Cancel" onPress={() => router.back()} />
      </Stack.Toolbar>
      <Stack.Toolbar placement="right">
        <ToolbarButton
          sf="arrow.up"
          label="Send"
          variant="prominent"
          disabled={!text.trim() || sending}
          onPress={() => void send()}
        />
      </Stack.Toolbar>
      <Host style={{ flex: 1 }}>
        <FieldGroup>
          <FieldGroup.Section>
            <TextInput
              placeholder="Write a comment…"
              onChangeText={setText}
              multiline
              numberOfLines={6}
              autoFocus
            />
          </FieldGroup.Section>
        </FieldGroup>
      </Host>
    </>
  );
}
