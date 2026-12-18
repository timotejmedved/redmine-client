import { Button, FieldGroup, Host } from '@expo/ui';
import Constants from 'expo-constants';
import { Stack } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Alert } from 'react-native';

import { DestructiveButton, FootnoteText, ValueRow } from '@/components/form';
import { displayName, useAuth, useSession } from '@/lib/auth';

export default function AccountScreen() {
  const { signOut } = useAuth();
  const { user, baseUrl } = useSession();

  const confirmSignOut = () =>
    Alert.alert('Sign Out?', 'Your API key will be removed from this device.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign Out', style: 'destructive', onPress: () => void signOut() },
    ]);

  return (
    <>
      <Stack.Title large>Account</Stack.Title>
      <Host style={{ flex: 1 }}>
        <FieldGroup>
          <FieldGroup.Section title="Signed In As">
            <ValueRow label="Name" value={displayName(user) || '—'} />
            <ValueRow label="Login" value={user.login || '—'} />
            {user.mail ? <ValueRow label="Email" value={user.mail} /> : null}
          </FieldGroup.Section>

          <FieldGroup.Section title="Server">
            <ValueRow label="URL" value={baseUrl.replace(/^https?:\/\//, '')} />
            <Button
              variant="text"
              label="Open in Browser"
              onPress={() => void WebBrowser.openBrowserAsync(baseUrl)}
            />
            <Button
              variant="text"
              label="My Account Settings"
              onPress={() => void WebBrowser.openBrowserAsync(`${baseUrl}/my/account`)}
            />
          </FieldGroup.Section>

          <FieldGroup.Section>
            <DestructiveButton label="Sign Out" onPress={confirmSignOut} />
            <FieldGroup.SectionFooter>
              <FootnoteText>{`Redmine Client ${Constants.expoConfig?.version ?? ''}`}</FootnoteText>
            </FieldGroup.SectionFooter>
          </FieldGroup.Section>
        </FieldGroup>
      </Host>
    </>
  );
}
