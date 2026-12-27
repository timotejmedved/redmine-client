import { Button, FieldGroup, Host } from '@expo/ui';
import { router } from 'expo-router';

import { useAccountRows } from '@/components/account-switcher';
import { FootnoteText } from '@/components/form';
import { FormGroup } from '@/components/form-group';
import { SheetHeader } from '@/components/sheet-header';
import { useAuth } from '@/lib/auth';

/**
 * Opened from the avatar on the main screens: every signed-in account, to switch
 * with one tap. Switching starts the screens over, which also closes this sheet.
 */
export default function AccountsScreen() {
  const { accounts } = useAuth();
  const rows = useAccountRows({ onPressCurrent: () => router.back() });

  return (
    <>
      <SheetHeader title="Accounts" onCancel={() => router.back()} />
      <Host style={{ flex: 1 }}>
        <FormGroup>
          <FieldGroup.Section>
            {rows}
            {accounts.length > 1 ? (
              <FieldGroup.SectionFooter>
                <FootnoteText>
                  Each account keeps its own timer and notification setting.
                </FootnoteText>
              </FieldGroup.SectionFooter>
            ) : null}
          </FieldGroup.Section>
          <FieldGroup.Section>
            <Button
              variant="text"
              label="Add Account…"
              onPress={() => router.replace('/add-account')}
            />
            <Button
              variant="text"
              label="Manage Accounts"
              onPress={() => router.navigate('/account')}
            />
          </FieldGroup.Section>
        </FormGroup>
      </Host>
    </>
  );
}
