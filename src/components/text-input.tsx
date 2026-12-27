import { TextInput as UniversalTextInput, type TextInputProps } from '@expo/ui';
import { Platform } from 'react-native';

import { usePalette } from '@/constants/theme';

/**
 * Native text field for forms. On Android @expo/ui draws the placeholder in the
 * same color as typed text, so an empty field looks filled in; dim it there.
 */
export function TextInput(props: TextInputProps) {
  const palette = usePalette();
  return (
    <UniversalTextInput
      placeholderTextColor={Platform.OS === 'android' ? palette.tertiaryLabel : undefined}
      {...props}
    />
  );
}
