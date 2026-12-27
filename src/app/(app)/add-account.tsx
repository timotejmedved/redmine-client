import { Host } from '@expo/ui';
import { router } from 'expo-router';

import { FormGroup } from '@/components/form-group';
import { SheetHeader } from '@/components/sheet-header';
import { SignInForm } from '@/components/sign-in-form';

/**
 * Signs in to another server, or as another user, while staying signed in to
 * the current account. On success the app switches to the new account, which
 * starts the screens over and closes this sheet.
 */
export default function AddAccountScreen() {
  return (
    <>
      <SheetHeader title="Add Account" onCancel={() => router.back()} />
      <Host style={{ flex: 1 }}>
        <FormGroup>
          <SignInForm
            onSignedIn={({ reopened }) => {
              // Signed in again to the account that's already open: nothing closed the sheet.
              if (!reopened) router.back();
            }}
          />
        </FormGroup>
      </Host>
    </>
  );
}
