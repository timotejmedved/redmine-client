import ArrowDropDownIcon from '@expo/material-symbols/arrow_drop_down.xml';
import CheckIcon from '@expo/material-symbols/check.xml';
import { Picker as UniversalPicker } from '@expo/ui';
import {
  DropdownMenuItem,
  ExposedDropdownMenu,
  ExposedDropdownMenuBox,
  Icon,
  Text,
  TextField,
  type TextFieldRef,
} from '@expo/ui/jetpack-compose';
import {
  fillMaxWidth,
  menuAnchor,
  onVisibilityChanged,
} from '@expo/ui/jetpack-compose/modifiers';
import {
  Children,
  isValidElement,
  useEffect,
  useRef,
  useState,
  type ComponentProps,
  type ReactElement,
} from 'react';

type Value = string | number;
type ItemProps<T extends Value> = { label: string; value: T };
type Props<T extends Value> = Pick<
  ComponentProps<typeof UniversalPicker<T>>,
  'selectedValue' | 'onValueChange' | 'children'
>;

/**
 * @expo/ui's Picker for Android with the two things it lacks: the dropdown arrow
 * that tells it apart from a text field, and the full width of its row.
 */
export function Picker<T extends Value>({ selectedValue, onValueChange, children }: Props<T>) {
  const items = Children.toArray(children)
    .filter(
      (child): child is ReactElement<ItemProps<T>> =>
        isValidElement(child) && child.type === UniversalPicker.Item,
    )
    .map((child) => child.props);
  const label = items.find((item) => item.value === selectedValue)?.label ?? '';

  const [expanded, setExpanded] = useState(false);
  const [visible, setVisible] = useState(false);
  const field = useRef<TextFieldRef>(null);

  // The field keeps its own text, and can only be told to change it once it's on screen.
  useEffect(() => {
    if (visible) void field.current?.setText(label);
  }, [label, visible]);

  return (
    <ExposedDropdownMenuBox
      expanded={expanded}
      onExpandedChange={setExpanded}
      modifiers={[fillMaxWidth()]}>
      <TextField
        ref={field}
        readOnly
        singleLine
        modifiers={[menuAnchor(), fillMaxWidth(), onVisibilityChanged(setVisible)]}>
        <TextField.TrailingIcon>
          <Icon source={ArrowDropDownIcon} size={24} />
        </TextField.TrailingIcon>
      </TextField>
      <ExposedDropdownMenu expanded={expanded} onDismissRequest={() => setExpanded(false)}>
        {items.map((item) => (
          <DropdownMenuItem
            key={String(item.value)}
            onClick={() => {
              onValueChange(item.value);
              setExpanded(false);
            }}>
            <DropdownMenuItem.Text>
              <Text>{item.label}</Text>
            </DropdownMenuItem.Text>
            {item.value === selectedValue ? (
              <DropdownMenuItem.TrailingIcon>
                <Icon source={CheckIcon} size={20} />
              </DropdownMenuItem.TrailingIcon>
            ) : null}
          </DropdownMenuItem>
        ))}
      </ExposedDropdownMenu>
    </ExposedDropdownMenuBox>
  );
}

Picker.Item = UniversalPicker.Item;
