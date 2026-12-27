import { FieldGroup, Host } from '@expo/ui';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';

import { FieldRow, FootnoteText } from '@/components/form';
import { FormGroup } from '@/components/form-group';
import { Picker } from '@/components/picker';
import { SheetHeader } from '@/components/sheet-header';
import { TextInput } from '@/components/text-input';
import { useSession } from '@/lib/auth';
import { notifyIssuesChanged } from '@/lib/events';
import { issueIdFromLink } from '@/lib/links';
import type { RelationType } from '@/lib/redmine/types';
import { RELATION_CHOICES } from '@/lib/relations';

export default function AddRelationScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const issueId = Number(id);
  const { client, baseUrl } = useSession();
  const [type, setType] = useState<RelationType>('relates');
  const [target, setTarget] = useState('');
  const [delay, setDelay] = useState('');
  const [saving, setSaving] = useState(false);

  // Accepts "123", "#123" or a pasted link to the issue.
  const otherId = issueIdFromLink(target, baseUrl);
  const hasDelay = type === 'precedes' || type === 'follows';
  const delayDays = delay.trim() ? Number(delay.trim()) : undefined;
  const delayValid = delayDays === undefined || (Number.isInteger(delayDays) && delayDays >= 0);
  const problem = !target.trim()
    ? undefined
    : !otherId
      ? 'Enter an issue number, e.g. 123, or paste a link to an issue on this server.'
      : otherId === issueId
        ? 'An issue can’t be related to itself.'
        : hasDelay && !delayValid
          ? 'Enter the delay as a whole number of days.'
          : undefined;
  const canSave = !!otherId && otherId !== issueId && !problem && !saving;

  async function save() {
    if (!canSave || !otherId) return;
    setSaving(true);
    try {
      await client.createRelation(issueId, {
        issue_to_id: otherId,
        relation_type: type,
        ...(hasDelay && delayDays ? { delay: delayDays } : null),
      });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      notifyIssuesChanged(issueId);
      notifyIssuesChanged(otherId);
      router.back();
    } catch (error) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert('Could Not Add Relation', (error as Error).message);
      setSaving(false);
    }
  }

  return (
    <>
      <SheetHeader
        title={`Relate #${issueId}`}
        onCancel={() => router.back()}
        onDone={() => void save()}
        doneDisabled={!canSave}
        busy={saving}
        doneLabel="Add"
      />
      <Host style={{ flex: 1 }}>
        <FormGroup>
          <FieldGroup.Section>
            <FieldRow label={`#${issueId}`}>
              <Picker<RelationType> selectedValue={type} onValueChange={setType}>
                {RELATION_CHOICES.map((c) => (
                  <Picker.Item key={c.value} label={c.label} value={c.value} />
                ))}
              </Picker>
            </FieldRow>
            <TextInput
              placeholder="Issue number or link"
              keyboardType="numbers-and-punctuation"
              autoFocus
              onChangeText={setTarget}
            />
            {hasDelay ? (
              <TextInput
                placeholder="Delay in days (optional)"
                keyboardType="number-pad"
                onChangeText={setDelay}
              />
            ) : null}
            <FieldGroup.SectionFooter>
              <FootnoteText>
                {problem ??
                  (hasDelay
                    ? 'With a delay, Redmine keeps the follow-up issue’s start date that many days after the earlier issue ends.'
                    : 'Related issues are listed on both issues.')}
              </FootnoteText>
            </FieldGroup.SectionFooter>
          </FieldGroup.Section>
        </FormGroup>
      </Host>
    </>
  );
}
