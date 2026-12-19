import BookmarkIcon from '@expo/material-symbols/bookmark.xml';
import FilterListIcon from '@expo/material-symbols/filter_list.xml';
import { Stack } from 'expo-router';
import { Platform, type ImageSourcePropType } from 'react-native';
import type { SFSymbol } from 'sf-symbols-typescript';

import type { IssueStatusFilter } from '@/lib/redmine/types';

/*
 * These are plain functions, not components: call them as `{toolbarButton({...})}`.
 * Stack.Toolbar (left/right) only keeps children that are *direct*
 * <Stack.Toolbar.Button>/<Stack.Toolbar.Menu> elements, and silently drops
 * anything wrapped in a custom component like <ToolbarButton />.
 */

/**
 * Header toolbar button. iOS gets SF Symbols on Liquid Glass buttons; Android
 * gets Material Symbols icon buttons in the top app bar. On Android a toolbar
 * button or menu without an image icon renders nothing (SF Symbols and labels
 * are ignored there), so `md` is required: an `@expo/material-symbols` XML asset.
 */
export function toolbarButton({
  key,
  sf,
  md,
  label,
  onPress,
  variant,
  disabled,
}: {
  key?: string;
  sf: SFSymbol;
  md: ImageSourcePropType;
  label: string;
  onPress: () => void;
  variant?: 'plain' | 'done' | 'prominent';
  disabled?: boolean;
}) {
  if (Platform.OS === 'ios') {
    return (
      <Stack.Toolbar.Button
        key={key}
        icon={sf}
        accessibilityLabel={label}
        onPress={onPress}
        variant={variant}
        disabled={disabled}
      />
    );
  }
  return (
    <Stack.Toolbar.Button
      key={key}
      icon={md}
      accessibilityLabel={label}
      onPress={onPress}
      disabled={disabled}
    />
  );
}

/**
 * Icon for a Stack.Toolbar.MenuAction or submenu: the SF Symbol on iOS, the
 * Material Symbol (`@expo/material-symbols` XML asset) on Android, where SF
 * Symbol names are ignored.
 */
export function menuIcon(sf: SFSymbol, md: ImageSourcePropType): SFSymbol | ImageSourcePropType {
  return Platform.OS === 'ios' ? sf : md;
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

export type MenuOption<T extends string> = { value: T; label: string };

/**
 * Filter and sort menu for issue lists. Pass `scopes` to add a "Show" section
 * (whose issues to list) and `queries` for the server's saved queries; leave out
 * `onStatusChange` to hide the status filter (saved queries bring their own).
 */
export function filterMenu<S extends string = string>({
  status,
  onStatusChange,
  sort,
  onSortChange,
  scope,
  scopes,
  queries,
  onScopeChange,
}: {
  status: IssueStatusFilter;
  onStatusChange?: (value: IssueStatusFilter) => void;
  sort: string;
  onSortChange: (value: string) => void;
  scope?: S;
  scopes?: MenuOption<S>[];
  queries?: MenuOption<S>[];
  onScopeChange?: (value: S) => void;
}) {
  const ios = Platform.OS === 'ios';
  return (
    <Stack.Toolbar.Menu
      key="filter"
      icon={ios ? 'line.3.horizontal.decrease' : FilterListIcon}
      accessibilityLabel="Filter and sort">
      {scopes?.length && onScopeChange ? (
        <Stack.Toolbar.Menu inline title="Show">
          {scopes.map((s) => (
            <Stack.Toolbar.MenuAction
              key={s.value}
              isOn={scope === s.value}
              onPress={() => onScopeChange(s.value)}>
              {s.label}
            </Stack.Toolbar.MenuAction>
          ))}
          {queries?.length ? (
            <Stack.Toolbar.Menu
              title="Saved Queries"
              icon={menuIcon('line.3.horizontal.decrease.circle', BookmarkIcon)}>
              {queries.map((q) => (
                <Stack.Toolbar.MenuAction
                  key={q.value}
                  isOn={scope === q.value}
                  onPress={() => onScopeChange(q.value)}>
                  {q.label}
                </Stack.Toolbar.MenuAction>
              ))}
            </Stack.Toolbar.Menu>
          ) : null}
        </Stack.Toolbar.Menu>
      ) : null}
      {onStatusChange ? (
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
      ) : null}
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
