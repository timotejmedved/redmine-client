import { FieldGroup, Host, Switch } from '@expo/ui';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';

import { FootnoteText } from '@/components/form';
import { FormGroup } from '@/components/form-group';
import { SheetHeader } from '@/components/sheet-header';
import { ErrorView, LoadingView } from '@/components/state-views';
import { useAsync } from '@/hooks/use-async';
import { useSession } from '@/lib/auth';
import { notifyIssuesChanged } from '@/lib/events';
import type { NamedRef } from '@/lib/redmine/types';

/**
 * Add and remove watchers: everyone in the issue's project, with a switch each.
 * Changes are saved as they're made.
 */
export default function WatchersScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const issueId = Number(id);
  const { client, user } = useSession();

  const { data, error, refresh } = useAsync(`watchers-${issueId}`, async () => {
    const issue = await client.issue(issueId);
    const memberships = await client.memberships(issue.project.id).catch(() => []);
    const people = new Map<number, string>();
    for (const m of memberships) {
      const who = m.user ?? m.group;
      if (who) people.set(who.id, who.name);
    }
    // Watchers who aren't project members (e.g. admins) still show up.
    for (const w of issue.watchers ?? []) people.set(w.id, w.name);
    people.set(user.id, `${user.firstname} ${user.lastname}`.trim() || user.login);
    const list: NamedRef[] = [...people].map(([pid, name]) => ({ id: pid, name }));
    list.sort((a, b) => (a.id === user.id ? -1 : b.id === user.id ? 1 : a.name.localeCompare(b.name)));
    return { people: list, watchers: new Set((issue.watchers ?? []).map((w) => w.id)), canSee: !!issue.watchers };
  });

  const [overrides, setOverrides] = useState<ReadonlyMap<number, boolean>>(new Map());
  const [busy, setBusy] = useState<ReadonlySet<number>>(new Set());

  async function toggle(person: NamedRef, on: boolean) {
    setBusy((b) => new Set(b).add(person.id));
    setOverrides((o) => new Map(o).set(person.id, on));
    try {
      if (on) await client.addWatcher(issueId, person.id);
      else await client.removeWatcher(issueId, person.id);
      void Haptics.selectionAsync();
      notifyIssuesChanged(issueId);
    } catch (e) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setOverrides((o) => new Map(o).set(person.id, !on));
      Alert.alert(on ? 'Could Not Add Watcher' : 'Could Not Remove Watcher', (e as Error).message);
    } finally {
      setBusy((b) => {
        const next = new Set(b);
        next.delete(person.id);
        return next;
      });
    }
  }

  const close = () => router.back();

  if (!data) {
    return (
      <>
        <SheetHeader title="Watchers" onCancel={close} />
        {error ? <ErrorView error={error} onRetry={refresh} /> : <LoadingView />}
      </>
    );
  }

  return (
    <>
      <SheetHeader title={`Watchers of #${issueId}`} onCancel={close} onDone={close} doneLabel="Done" />
      <Host style={{ flex: 1 }}>
        <FormGroup>
          <FieldGroup.Section>
            {data.people.map((person) => (
              <Switch
                key={person.id}
                label={person.id === user.id ? `${person.name} (You)` : person.name}
                value={overrides.get(person.id) ?? data.watchers.has(person.id)}
                disabled={busy.has(person.id)}
                onValueChange={(on) => void toggle(person, on)}
              />
            ))}
            <FieldGroup.SectionFooter>
              <FootnoteText>
                {data.canSee
                  ? 'Watchers get email notifications about changes to this issue.'
                  : 'Your role can’t see who watches this issue, so the switches start off. Turning one on still adds that person.'}
              </FootnoteText>
            </FieldGroup.SectionFooter>
          </FieldGroup.Section>
        </FormGroup>
      </Host>
    </>
  );
}
