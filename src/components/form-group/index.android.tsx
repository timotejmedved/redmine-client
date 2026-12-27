import { LazyColumn, useMaterialColors } from '@expo/ui/jetpack-compose';
import { background, padding } from '@expo/ui/jetpack-compose/modifiers';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useKeyboardHeight } from '@/hooks/use-keyboard-height';

import type { FormGroupProps } from './types';

/**
 * The scrolling container of a native form. Its children must be
 * <FieldGroup.Section>s, or components that render any number of them.
 *
 * This is @expo/ui's <FieldGroup> without its grouping step. On Android
 * FieldGroup only recognizes sections that are its direct children: a component
 * that renders sections (like <SignInForm>) is taken for a single row and put in
 * a Material ListItem, which shows only the first section and drops the rest.
 * LazyColumn makes an item of every section, wherever in the tree it's rendered.
 *
 * Android draws edge to edge, so it also keeps the rows above the keyboard and
 * the navigation bar: without this the keyboard covers the bottom fields and the
 * list can't scroll them out from under it.
 */
export function FormGroup({ children, aboveTabBar }: FormGroupProps) {
  const colors = useMaterialColors();
  const keyboard = useKeyboardHeight();
  const { bottom } = useSafeAreaInsets();
  // The keyboard's height already includes the navigation bar below it.
  const inset = aboveTabBar ? 0 : Math.max(keyboard, bottom);

  return (
    <LazyColumn
      verticalArrangement={{ spacedBy: 24 }}
      contentPadding={{ start: 16, end: 16, top: 16, bottom: 16 }}
      modifiers={[background(colors.surface), padding(0, 0, 0, inset)]}>
      {children}
    </LazyColumn>
  );
}
