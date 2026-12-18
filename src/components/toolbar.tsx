import { Stack } from 'expo-router';
import { Platform } from 'react-native';
import type { SFSymbol } from 'sf-symbols-typescript';

import type { IssueStatusFilter } from '@/lib/redmine/types';

/**
 * Header toolbar items. iOS gets SF Symbols on Liquid Glass buttons; Android
 * gets text actions in the Material top app bar (SF Symbols don't exist there).
 */
export function ToolbarButton({
  sf,
  label,
  onPress,
  variant,
  disabled,
}: {
  sf: SFSymbol;
  label: string;
  onPress: () => void;
  variant?: 'plain' | 'done' | 'prominent';
  disabled?: boolean;
}) {
  if (Platform.OS === 'ios') {
    return (
      <Stack.Toolbar.Button
        icon={sf}
        accessibilityLabel={label}
        onPress={onPress}
        variant={variant}
        disabled={disabled}
      />
    );
  }
  return (
    <Stack.Toolbar.Button onPress={onPress} disabled={disabled}>
      <Stack.Toolbar.Label>{label}</Stack.Toolbar.Label>
    </Stack.Toolbar.Button>
  );
}

export const STATUS_FILTERS: { value: IssueStatusFilter; label: string }[] = [
  { value: 'open', label: 'Open' },
  { value: 'closed', label: 'Closed' },
  { value: '*', label: 'All' },
];

export const SORTS = [
  { value: 'updated_on:desc', label: 'Recently Updated' },
  { value: 'priority:desc,updated_on:desc', label: 'Priority' },
  { value: 'created_on:desc', label: 'Newest' },
  { value: 'id:asc', label: 'Oldest' },
];

export function FilterMenu({
  status,
  onStatusChange,
  sort,
  onSortChange,
}: {
  status: IssueStatusFilter;
  onStatusChange: (value: IssueStatusFilter) => void;
  sort: string;
  onSortChange: (value: string) => void;
}) {
  const ios = Platform.OS === 'ios';
  return (
    <Stack.Toolbar.Menu
      icon={ios ? 'line.3.horizontal.decrease' : undefined}
      accessibilityLabel="Filter and sort">
      {ios ? null : <Stack.Toolbar.Label>Filter</Stack.Toolbar.Label>}
      <Stack.Toolbar.Menu inline title="Status">
        {STATUS_FILTERS.map((f) => (
          <Stack.Toolbar.MenuAction
            key={f.value}
            isOn={status === f.value}
            onPress={() => onStatusChange(f.value)}>
            {f.label}
          </Stack.Toolbar.MenuAction>
        ))}
      </Stack.Toolbar.Menu>
      <Stack.Toolbar.Menu inline title="Sort By">
        {SORTS.map((s) => (
          <Stack.Toolbar.MenuAction
            key={s.value}
            isOn={sort === s.value}
            onPress={() => onSortChange(s.value)}>
            {s.label}
          </Stack.Toolbar.MenuAction>
        ))}
      </Stack.Toolbar.Menu>
    </Stack.Toolbar.Menu>
  );
}
