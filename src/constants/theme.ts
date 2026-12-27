import { Platform, PlatformColor, useColorScheme, type ColorValue } from 'react-native';

/**
 * Native semantic colors. On iOS these are UIKit system colors, so they follow
 * light/dark mode, increased contrast and Liquid Glass tinting automatically.
 * Android uses Material 3 baseline values for the current scheme.
 */
export type Palette = {
  label: ColorValue;
  secondaryLabel: ColorValue;
  tertiaryLabel: ColorValue;
  background: ColorValue;
  groupedBackground: ColorValue;
  cell: ColorValue;
  separator: ColorValue;
  tint: ColorValue;
  /** Icons and text on a `tint` background. */
  onTint: ColorValue;
  red: ColorValue;
  green: ColorValue;
  orange: ColorValue;
  gray: ColorValue;
  fill: ColorValue;
};

// Built only on iOS: react-native-web has no PlatformColor, and the web server
// export (run as part of every native release bundle) evaluates this module.
const ios: Palette | null =
  Platform.OS === 'ios'
    ? {
        label: PlatformColor('label'),
        secondaryLabel: PlatformColor('secondaryLabel'),
        tertiaryLabel: PlatformColor('tertiaryLabel'),
        background: PlatformColor('systemBackground'),
        groupedBackground: PlatformColor('systemGroupedBackground'),
        cell: PlatformColor('secondarySystemGroupedBackground'),
        separator: PlatformColor('separator'),
        tint: PlatformColor('systemBlue'),
        onTint: 'white',
        red: PlatformColor('systemRed'),
        green: PlatformColor('systemGreen'),
        orange: PlatformColor('systemOrange'),
        gray: PlatformColor('systemGray'),
        fill: PlatformColor('tertiarySystemFill'),
      }
    : null;

const androidLight: Palette = {
  label: '#1B1B1F',
  secondaryLabel: '#46464F',
  tertiaryLabel: '#77767F',
  background: '#FBF8FF',
  groupedBackground: '#F3F0F7',
  cell: '#FFFFFF',
  separator: '#C7C5D0',
  tint: '#3D5AFE',
  onTint: '#FFFFFF',
  red: '#BA1A1A',
  green: '#1E8E3E',
  orange: '#E37400',
  gray: '#77767F',
  fill: '#E4E1EC',
};

const androidDark: Palette = {
  label: '#E4E1E6',
  secondaryLabel: '#C7C5D0',
  tertiaryLabel: '#918F9A',
  background: '#131316',
  groupedBackground: '#131316',
  cell: '#1F1F23',
  separator: '#46464F',
  tint: '#B9C3FF',
  onTint: '#1B1B1F',
  red: '#FFB4AB',
  green: '#81C995',
  orange: '#FDD663',
  gray: '#918F9A',
  fill: '#2A2A2F',
};

export function usePalette(): Palette {
  const scheme = useColorScheme();
  if (ios) return ios;
  return scheme === 'dark' ? androidDark : androidLight;
}

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 12,
  four: 16,
  five: 20,
  six: 32,
} as const;

export const Radius = Platform.select({ ios: 26, default: 16 });
