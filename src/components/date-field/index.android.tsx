import { Button, Column, Switch } from '@expo/ui';
import { DatePickerDialog } from '@expo/ui/jetpack-compose';
import { useState } from 'react';

import { FieldRow } from '@/components/form';
import { formatDate, isoDate } from '@/lib/format';

import type { DateFieldProps } from './types';

/**
 * Optional date inside a native form: a switch, and while it's on, a row that opens
 * the Material 3 date picker dialog. Material pickers work in UTC midnight.
 *
 * One Column, not a fragment: a form section gives each child one row, and a
 * Material row shows only the first view in it.
 */
export function DateField({ label, value, onChange, suggested }: DateFieldProps) {
  const [open, setOpen] = useState(false);
  return (
    <Column>
      <Switch
        label={label}
        value={!!value}
        onValueChange={(on) => onChange(on ? suggested || isoDate(new Date()) : '')}
      />
      {value ? (
        <FieldRow label="Date">
          <Button variant="text" label={formatDate(value)} onPress={() => setOpen(true)} />
        </FieldRow>
      ) : null}
      {open ? (
        <DatePickerDialog
          initialDate={value || null}
          onDateSelected={(date) => {
            onChange(date.toISOString().slice(0, 10));
            setOpen(false);
          }}
          onDismissRequest={() => setOpen(false)}
        />
      ) : null}
    </Column>
  );
}
