import { Button, FieldGroup, Host } from '@expo/ui';
import { Stack, router } from 'expo-router';

import { FootnoteText } from '@/components/form';
import { SignInForm } from '@/components/sign-in-form';
import { APP_INFO } from '@/constants/app-info';

export default function SignInScreen() {
  return (
    <>
      <Stack.Title large>{APP_INFO.appName}</Stack.Title>
      <Host style={{ flex: 1 }}>
        <FieldGroup>
          <SignInForm />
          <FieldGroup.Section>
            <Button
              variant="text"
              label="Privacy Policy"
              onPress={() => router.push('/legal/privacy')}
            />
            <Button
              variant="text"
              label="Terms of Use"
              onPress={() => router.push('/legal/terms')}
            />
            <FieldGroup.SectionFooter>
              <FootnoteText>{`${APP_INFO.appName} by Deltok.si`}</FootnoteText>
            </FieldGroup.SectionFooter>
          </FieldGroup.Section>
        </FieldGroup>
      </Host>
    </>
  );
}
