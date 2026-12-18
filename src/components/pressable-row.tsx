import type { ReactNode } from 'react';
import {
  Platform,
  Pressable,
  View,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { usePalette } from '@/constants/theme';

type Props = Omit<PressableProps, 'style' | 'children'> & {
  /** Layout/background for the row. Applied to an inner view, not the Pressable. */
  contentStyle?: StyleProp<ViewStyle>;
  children: ReactNode;
};

/**
 * A tappable list row that is safe to use as `<Link asChild>`'s child.
 *
 * expo-router's Link merges props through a Radix `Slot`, which spreads `style`
 * as an object: a `style={({ pressed }) => …}` function becomes `{}` and an
 * array throws in dev. Keeping the row's styles on an inner view avoids both.
 */
export function PressableRow({ contentStyle, children, ...props }: Props) {
  const palette = usePalette();
  return (
    <Pressable android_ripple={{ color: palette.fill, foreground: true }} {...props}>
      {({ pressed }) => (
        <View
          style={[
            contentStyle,
            pressed && Platform.OS !== 'android' && { backgroundColor: palette.fill },
          ]}>
          {children}
        </View>
      )}
    </Pressable>
  );
}
