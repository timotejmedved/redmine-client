import { Button, Row, Spacer, Text } from '@expo/ui';
import { foregroundStyle } from '@expo/ui/swift-ui/modifiers';
import type { ReactNode } from 'react';
import { Platform, useColorScheme } from 'react-native';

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
  return (
    <Button
      variant="text"
      label={label}
      onPress={onPress}
      modifiers={[foregroundStyle('red')]}
    />
  );
}
