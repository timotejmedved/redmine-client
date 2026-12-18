import { Switch } from '@expo/ui';
import { DatePicker } from '@expo/ui/swift-ui';
import { datePickerStyle } from '@expo/ui/swift-ui/modifiers';

import { isoDate } from '@/lib/format';

import type { DateFieldProps } from './types';

/** Local noon, so the picker never shows the day before or after in any time zone. */
const toDate = (iso: string) => new Date(`${iso}T12:00:00`);

/**
 * Optional date inside a native form: a switch, and while it's on, SwiftUI's compact
 * date picker (like the date rows in Reminders).
 */
export function DateField({ label, value, onChange, suggested }: DateFieldProps) {
  return (
    <>
      <Switch
        label={label}
        value={!!value}
        onValueChange={(on) => onChange(on ? suggested || isoDate(new Date()) : '')}
      />
      {value ? (
        <DatePicker
          title="Date"
          selection={toDate(value)}
          displayedComponents={['date']}
          onDateChange={(date) => onChange(isoDate(date))}
          modifiers={[datePickerStyle('compact')]}
        />
      ) : null}
    </>
  );
}
