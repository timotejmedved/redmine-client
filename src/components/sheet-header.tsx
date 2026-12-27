import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ColorValue,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { SFSymbol } from 'sf-symbols-typescript';

import { Spacing, usePalette } from '@/constants/theme';

const GLASS = isLiquidGlassAvailable();
const SIZE = 44;

type Props = {
  title: string;
  onCancel: () => void;
  /** Omit to show only the cancel button. */
  onDone?: () => void;
  doneDisabled?: boolean;
  /** Shows a spinner in place of the done icon. */
  busy?: boolean;
  doneIcon?: SFSymbol;
  doneLabel?: string;
};

/**
 * Header for formSheet screens: ✕, title, ✓. Drawn in the sheet's content because
 * native header bar buttons don't show up in sheets, so the routes using this hide
 * the native header (`headerShown: false`). On Android these routes are full-screen
 * dialogs (see `sheet()` in app/(app)/_layout.tsx), so it clears the status bar.
 */
export function SheetHeader({
  title,
  onCancel,
  onDone,
  doneDisabled,
  busy,
  doneIcon = 'checkmark',
  doneLabel = 'Save',
}: Props) {
  const palette = usePalette();
  const { top } = useSafeAreaInsets();
  const doneEnabled = !doneDisabled && !busy;

  return (
    <View style={[styles.bar, Platform.OS === 'android' && { paddingTop: top + Spacing.two }]}>
      <CircleButton
        icon={{ ios: 'xmark', android: 'close', web: 'close' }}
        label="Cancel"
        onPress={onCancel}
        iconColor={palette.label}
      />
      <Text style={[styles.title, { color: palette.label }]} numberOfLines={1}>
        {title}
      </Text>
      {onDone ? (
        <CircleButton
          icon={{ ios: doneIcon, android: 'check', web: 'check' }}
          label={doneLabel}
          onPress={onDone}
          disabled={!doneEnabled}
          busy={busy}
          iconColor={doneEnabled ? palette.onTint : palette.tertiaryLabel}
          tint={doneEnabled ? palette.tint : undefined}
        />
      ) : (
        <View style={styles.placeholder} />
      )}
    </View>
  );
}

function CircleButton({
  icon,
  label,
  onPress,
  disabled,
  busy,
  iconColor,
  tint,
}: {
  icon: SymbolViewProps['name'];
  label: string;
  onPress: () => void;
  disabled?: boolean;
  busy?: boolean;
  iconColor: ColorValue;
  /** Filled (prominent) background color. */
  tint?: ColorValue;
}) {
  const palette = usePalette();
  const content = busy ? (
    <ActivityIndicator color={palette.secondaryLabel} />
  ) : (
    <SymbolView name={icon} size={18} weight="semibold" tintColor={iconColor} />
  );

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled, busy }}
      style={({ pressed }) => pressed && styles.pressed}>
      {GLASS ? (
        <GlassView style={styles.circle} tintColor={tint} isInteractive>
          {content}
        </GlassView>
      ) : (
        <View style={[styles.circle, { backgroundColor: tint ?? palette.fill }]}>{content}</View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.four,
    paddingBottom: Spacing.two,
  },
  title: { flex: 1, fontSize: 17, fontWeight: '600', textAlign: 'center' },
  circle: {
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  placeholder: { width: SIZE, height: SIZE },
  pressed: { opacity: 0.6 },
});
