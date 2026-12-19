import ArrowBackIcon from '@expo/material-symbols/arrow_back.xml';
import ChangeCircleIcon from '@expo/material-symbols/change_circle.xml';
import CheckIcon from '@expo/material-symbols/check.xml';
import ChevronRightIcon from '@expo/material-symbols/chevron_right.xml';
import OpenInBrowserIcon from '@expo/material-symbols/open_in_browser.xml';
import PersonCheckIcon from '@expo/material-symbols/person_check.xml';
import ShareIcon from '@expo/material-symbols/share.xml';
import { BottomSheet, Column, Icon, ListItem, ScrollView, Text } from '@expo/ui';
import { useState } from 'react';
import type { ImageSourcePropType } from 'react-native';

import { useIssueActions } from '@/lib/issue-actions';
import { useMetadata } from '@/lib/metadata';
import type { Issue } from '@/lib/redmine/types';

import type { IssueActionsSheetProps } from './types';

/** Rows sit on the sheet's own surface rather than ListItem's default one. */
const ROW_COLORS = { containerColor: 'transparent' };

/**
 * Long-press actions for an issue row: a Material bottom sheet with the same
 * actions as the iOS context menu (Assign to Me, Change Status, Share, Open in
 * Browser). Render one per list and pass the long-pressed issue.
 */
export function IssueActionsSheet({ issue, onDismiss }: IssueActionsSheetProps) {
  const actions = useIssueActions();
  const { statuses } = useMetadata();
  // Keep showing the last issue while the sheet slides away.
  const [shown, setShown] = useState<Issue | null>(issue);
  const [view, setView] = useState<'actions' | 'status'>('actions');

  // A newly long-pressed issue opens on the actions, not where the last one was left.
  if (issue && issue !== shown) {
    setShown(issue);
    setView('actions');
  }

  /** Close the sheet, then act: Share and the browser open over the app. */
  const run = (action: (issue: Issue) => unknown) => () => {
    if (!shown) return;
    onDismiss();
    void action(shown);
  };

  const ordered = [...statuses.filter((s) => !s.is_closed), ...statuses.filter((s) => s.is_closed)];

  return (
    <BottomSheet isPresented={issue !== null} onDismiss={onDismiss} contentPadding={0}>
      {shown ? (
        <Column style={{ paddingHorizontal: 16, paddingBottom: 8 }} spacing={2}>
          <Text numberOfLines={1} textStyle={{ fontSize: 13 }}>
            {`${shown.tracker.name} #${shown.id}`}
          </Text>
          <Text numberOfLines={2} textStyle={{ fontSize: 17, fontWeight: '600' }}>
            {shown.subject}
          </Text>
        </Column>
      ) : null}

      {shown && view === 'actions' ? (
        <Column>
          <Row icon={PersonCheckIcon} onPress={run((i) => actions.assignToMe(i.id))}>
            Assign to Me
          </Row>
          {ordered.length ? (
            <Row
              icon={ChangeCircleIcon}
              trailing={ChevronRightIcon}
              supportingText={shown.status.name}
              onPress={() => setView('status')}>
              Change Status
            </Row>
          ) : null}
          <Row icon={ShareIcon} onPress={run((i) => actions.share(i.id, i.subject))}>
            Share
          </Row>
          <Row icon={OpenInBrowserIcon} onPress={run((i) => actions.openInBrowser(i.id))}>
            Open in Browser
          </Row>
        </Column>
      ) : null}

      {shown && view === 'status' ? (
        <Column>
          <Row icon={ArrowBackIcon} onPress={() => setView('actions')}>
            Change Status
          </Row>
          {/* Gets the height left in the sheet, so a long workflow scrolls. */}
          <ScrollView>
            {ordered.map((status) => {
              const current = status.id === shown.status.id;
              return (
                <Row
                  key={status.id}
                  trailing={current ? CheckIcon : undefined}
                  onPress={
                    current ? onDismiss : run((i) => actions.setStatus(i.id, status.id))
                  }>
                  {status.name}
                </Row>
              );
            })}
          </ScrollView>
        </Column>
      ) : null}
    </BottomSheet>
  );
}

function Row({
  icon,
  trailing,
  supportingText,
  onPress,
  children,
}: {
  icon?: ImageSourcePropType;
  trailing?: ImageSourcePropType;
  supportingText?: string;
  onPress: () => void;
  children: string;
}) {
  return (
    <ListItem
      colors={ROW_COLORS}
      onPress={onPress}
      leading={icon ? <Icon name={icon} size={24} /> : undefined}
      trailing={trailing ? <Icon name={trailing} size={24} /> : undefined}
      supportingText={supportingText}>
      {children}
    </ListItem>
  );
}
