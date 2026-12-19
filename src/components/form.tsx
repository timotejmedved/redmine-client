import { Button, FieldGroup, Row, Spacer, Text } from '@expo/ui';
import { foregroundStyle } from '@expo/ui/swift-ui/modifiers';
import type { ReactNode } from 'react';
import { Platform, useColorScheme } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useKeyboardHeight } from '@/hooks/use-keyboard-height';
import type { useUploads } from '@/lib/attachments';
import { formatBytes } from '@/lib/format';

/** Secondary text: SwiftUI's hierarchical style on iOS, Material on-surface-variant on Android. */
function useSecondaryText() {
  const dark = useColorScheme() === 'dark';
  return Platform.OS === 'ios'
    ? { modifiers: [foregroundStyle({ type: 'hierarchical', style: 'secondary' })] }
    : { textStyle: { color: dark ? '#C7C5D0' : '#46464F' } };
}

/**
 * The <FieldGroup> of a form screen that reaches the bottom of the window (the
 * sheets and sign-in). On Android, where the app draws edge to edge, it keeps
 * its rows above the keyboard and the navigation bar: without this the keyboard
 * covers the bottom fields and the list can't scroll them out from under it.
 * Not for tab screens, whose bottom edge already sits on the tab bar.
 */
export function FormGroup({ children }: { children: ReactNode }) {
  const keyboard = useKeyboardHeight();
  const { bottom } = useSafeAreaInsets();
  // The keyboard's height already includes the navigation bar below it.
  const style = Platform.OS === 'android' ? { paddingBottom: Math.max(keyboard, bottom) } : undefined;
  return <FieldGroup style={style}>{children}</FieldGroup>;
}

/** A "Label ......... content" row inside a native FieldGroup section. */
export function FieldRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Row alignment="center" spacing={12}>
      <Text>{label}</Text>
      <Spacer flexible />
      {children}
    </Row>
  );
}

export function ValueRow({ label, value }: { label: string; value: string }) {
  const secondary = useSecondaryText();
  return (
    <FieldRow label={label}>
      <Text numberOfLines={1} {...secondary}>
        {value}
      </Text>
    </FieldRow>
  );
}

export function FootnoteText({ children }: { children: string }) {
  const secondary = useSecondaryText();
  return (
    <Text {...secondary} textStyle={{ ...secondary.textStyle, fontSize: 13 }}>
      {children}
    </Text>
  );
}

export function DestructiveButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Button
      variant="text"
      label={label}
      onPress={onPress}
      modifiers={[foregroundStyle('red')]}
    />
  );
}

/**
 * Files to attach, as a native form section: each upload with its status, plus
 * an "Add Attachment…" button. Pair with `useUploads()` and send its `tokens`.
 */
export function AttachmentsSection({ uploads }: { uploads: ReturnType<typeof useUploads> }) {
  const secondary = useSecondaryText();
  return (
    <FieldGroup.Section title="Attachments">
      {uploads.items.map((item) => (
        <Row key={item.key} alignment="center" spacing={12}>
          <Text numberOfLines={1}>{item.name}</Text>
          <Spacer flexible />
          <Text
            numberOfLines={1}
            {...(item.error
              ? { modifiers: [foregroundStyle('red')], textStyle: { color: 'red' } }
              : secondary)}>
            {item.error
              ? 'Failed'
              : item.token
                ? formatBytes(item.size)
                : `${Math.round(item.progress * 100)}%`}
          </Text>
          {item.error ? (
            <Button variant="text" label="Retry" onPress={() => void uploads.retry(item.key)} />
          ) : null}
          <DestructiveButton label="Remove" onPress={() => uploads.remove(item.key)} />
        </Row>
      ))}
      <Button variant="text" label="Add Attachment…" onPress={() => void uploads.add()} />
      {uploads.hasErrors ? (
        <FieldGroup.SectionFooter>
          <FootnoteText>
            {uploads.items.find((i) => i.error)?.error ?? 'Some files could not be uploaded.'}
          </FootnoteText>
        </FieldGroup.SectionFooter>
      ) : null}
    </FieldGroup.Section>
  );
}
