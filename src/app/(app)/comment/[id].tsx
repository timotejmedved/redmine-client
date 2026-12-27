import { FieldGroup, Host, Switch } from '@expo/ui';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';

import { AttachmentsSection, FootnoteText } from '@/components/form';
import { FormGroup } from '@/components/form-group';
import { SheetHeader } from '@/components/sheet-header';
import { TextInput } from '@/components/text-input';
import { useUploads } from '@/lib/attachments';
import { useSession } from '@/lib/auth';
import { notifyIssuesChanged } from '@/lib/events';

export default function CommentScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const issueId = Number(id);
  const { client } = useSession();
  const [text, setText] = useState('');
  const [isPrivate, setIsPrivate] = useState(false);
  const [sending, setSending] = useState(false);
  const uploads = useUploads();
  const notes = text.trim();
  const canSend =
    (notes.length > 0 || uploads.tokens.length > 0) && !uploads.isUploading && !uploads.hasErrors;

  async function send() {
    if (!canSend || sending) return;
    setSending(true);
    try {
      await client.updateIssue(issueId, {
        ...(notes ? { notes, ...(isPrivate ? { private_notes: true } : null) } : null),
        ...(uploads.tokens.length ? { uploads: uploads.tokens } : null),
      });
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
      <SheetHeader
        title={`Comment on #${issueId}`}
        onCancel={() => router.back()}
        onDone={() => void send()}
        doneDisabled={!canSend}
        busy={sending}
        doneIcon="arrow.up"
        doneLabel="Send"
      />
      <Host style={{ flex: 1 }}>
        <FormGroup>
          <FieldGroup.Section>
            <TextInput
              placeholder="Write a comment…"
              onChangeText={setText}
              multiline
              numberOfLines={6}
              autoFocus
            />
            <Switch label="Private Comment" value={isPrivate} onValueChange={setIsPrivate} />
            <FieldGroup.SectionFooter>
              <FootnoteText>
                {isPrivate
                  ? 'Only people allowed to see private notes will see this comment. If you aren’t allowed to post private notes, the server posts it as a regular comment.'
                  : 'Everyone who can see this issue will see your comment.'}
              </FootnoteText>
            </FieldGroup.SectionFooter>
          </FieldGroup.Section>
          <AttachmentsSection uploads={uploads} />
        </FormGroup>
      </Host>
    </>
  );
}
