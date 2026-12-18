import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { Spacing, usePalette } from '@/constants/theme';

export function LoadingView() {
  return (
    <View style={styles.center}>
      <ActivityIndicator />
    </View>
  );
}

type MessageProps = {
  icon: SymbolViewProps['name'];
  title: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
};

/** Mirrors iOS ContentUnavailableView / Material empty states. */
export function MessageView({ icon, title, message, actionLabel, onAction }: MessageProps) {
  const palette = usePalette();
  return (
    <View style={styles.center}>
      <SymbolView name={icon} size={44} tintColor={palette.tertiaryLabel} />
      <Text style={[styles.title, { color: palette.label }]}>{title}</Text>
      {message ? (
        <Text style={[styles.message, { color: palette.secondaryLabel }]}>{message}</Text>
      ) : null}
      {actionLabel && onAction ? (
        <Pressable
          onPress={onAction}
          hitSlop={8}
          style={({ pressed }) => [styles.action, pressed && { opacity: 0.5 }]}>
          <Text style={[styles.actionText, { color: palette.tint }]}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function ErrorView({ error, onRetry }: { error: Error; onRetry?: () => void }) {
  return (
    <MessageView
      icon={{ ios: 'exclamationmark.triangle', android: 'error', web: 'error' }}
      title="Something went wrong"
      message={error.message}
      actionLabel={onRetry ? 'Try Again' : undefined}
      onAction={onRetry}
    />
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.six,
    gap: Spacing.two,
    minHeight: 320,
  },
  title: { fontSize: 20, fontWeight: '600', textAlign: 'center', marginTop: Spacing.two },
  message: { fontSize: 15, textAlign: 'center', lineHeight: 20 },
  action: { marginTop: Spacing.three },
  actionText: { fontSize: 17, fontWeight: '600' },
});
