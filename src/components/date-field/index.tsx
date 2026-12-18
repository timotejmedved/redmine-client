import { TextInput } from '@expo/ui';

import { FieldRow } from '@/components/form';

import type { DateFieldProps } from './types';

/** Web fallback: a plain "YYYY-MM-DD" text field. */
export function DateField({ label, value, onChange }: DateFieldProps) {
  return (
    <FieldRow label={label}>
      <TextInput
        placeholder="YYYY-MM-DD"
        defaultValue={value}
        onChangeText={(t) => {
          const text = t.trim();
          if (!text || /^\d{4}-\d{2}-\d{2}$/.test(text)) onChange(text);
        }}
      />
    </FieldRow>
  );
}
