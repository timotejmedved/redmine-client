import { FieldGroup } from '@expo/ui';

import type { FormGroupProps } from './types';

/** The scrolling container of a native form (see index.android.tsx for why it's wrapped). */
export function FormGroup({ children }: FormGroupProps) {
  return <FieldGroup>{children}</FieldGroup>;
}
