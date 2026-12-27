import { Button, FieldGroup, Row, Spacer, Text } from '@expo/ui';
import { foregroundStyle } from '@expo/ui/swift-ui/modifiers';
import type { ReactNode } from 'react';
import { Platform, useColorScheme } from 'react-native';

import { usePalette } from '@/constants/theme';
import type { useUploads } from '@/lib/attachments';
import { formatBytes } from '@/lib/format';

/** Secondary text: SwiftUI's hierarchical style on iOS, Material on-surface-variant on Android. */
function useSecondaryText() {
  const dark = useColorScheme() === 'dark';
  return Platform.OS === 'ios'
    ? { modifiers: [foregroundStyle({ type: 'hierarchical', style: 'secondary' })] }
    : { textStyle: { color: dark ? '#C7C5D0' : '#46464F' } };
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
  const palette = usePalette();
  // foregroundStyle is SwiftUI's; on Android the color goes on the label itself.
  if (Platform.OS === 'android') {
    return (
      <Button variant="text" onPress={onPress}>
        <Text textStyle={{ color: palette.red as string }}>{label}</Text>
      </Button>
    );
  }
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
