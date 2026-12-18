import { Button, FieldGroup, Host, Switch } from '@expo/ui';
import { Stack, router, type Href } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useEffect, useState } from 'react';
import { Alert, AppState, Linking, Platform } from 'react-native';

import { DestructiveButton, FootnoteText, ValueRow } from '@/components/form';
import { APP_INFO, filled } from '@/constants/app-info';
import { displayName, useAuth, useSession } from '@/lib/auth';
import {
  checkForIssueUpdates,
  disableIssueUpdates,
  enableIssueUpdates,
  getIssueUpdatesStatus,
  type IssueUpdatesStatus,
} from '@/lib/issue-updates';
import { appVersionLabel, canContactSupport, contactSupport } from '@/lib/support';

const supportUrl = filled(APP_INFO.support.url);
const developerWebsite = filled(APP_INFO.developer.website);
const copyrightYear = new Date().getFullYear();

const open = (href: Href) => router.push(href);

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

          <NotificationsSection />

          {canContactSupport || supportUrl ? (
            <FieldGroup.Section title="Support">
              {canContactSupport ? (
                <Button
                  variant="text"
                  label="Contact Support"
                  onPress={() => void contactSupport()}
                />
              ) : null}
              {supportUrl ? (
                <Button
                  variant="text"
                  label="Help & Support"
                  onPress={() => void WebBrowser.openBrowserAsync(supportUrl)}
                />
              ) : null}
            </FieldGroup.Section>
          ) : null}

          <FieldGroup.Section title="About">
            <ValueRow label="Version" value={appVersionLabel} />
            <ValueRow label="Developer" value={APP_INFO.developer.name} />
            {developerWebsite ? (
              <Button
                variant="text"
                label="Developer Website"
                onPress={() => void WebBrowser.openBrowserAsync(developerWebsite)}
              />
            ) : null}
          </FieldGroup.Section>

          <FieldGroup.Section title="Legal">
            <Button variant="text" label="Privacy Policy" onPress={() => open('/legal/privacy')} />
            <Button variant="text" label="Terms of Use" onPress={() => open('/legal/terms')} />
            <Button variant="text" label="Legal Notice" onPress={() => open('/legal/notice')} />
            <Button
              variant="text"
              label="Open-Source Licenses"
              onPress={() => open('/legal/licenses')}
            />
            <FieldGroup.SectionFooter>
              <FootnoteText>
                {`© ${copyrightYear} ${APP_INFO.developer.name}. Redmine is a trademark of its respective owner. ${APP_INFO.appName} is not affiliated with or endorsed by the Redmine project.`}
              </FootnoteText>
            </FieldGroup.SectionFooter>
          </FieldGroup.Section>

          <FieldGroup.Section>
            <DestructiveButton label="Sign Out" onPress={confirmSignOut} />
            <FieldGroup.SectionFooter>
              <FootnoteText>
                Signing out removes your server address, API key, any running timer and your
                notification setting from this device. Your Redmine account itself is managed by
                your server’s administrator.
              </FootnoteText>
            </FieldGroup.SectionFooter>
          </FieldGroup.Section>
        </FieldGroup>
      </Host>
    </>
  );
}

const NOTIFICATIONS_FOOTER: Record<IssueUpdatesStatus, string> = {
  on: 'You’ll be notified when someone else changes an issue you’re assigned to, reported or watch. Redmine can’t send notifications itself, so the app checks your server in the background. Your phone decides when, so notifications can be delayed by an hour or more, and they stop if you force-quit the app.',
  off: 'Get notified when someone else changes an issue you’re assigned to, reported or watch. The app checks your server in the background, so notifications can be delayed.',
  blocked: 'Notifications are turned off for this app in your device settings.',
  unavailable:
    Platform.OS === 'ios'
      ? 'Turn on Background App Refresh for this app in Settings (and turn off Low Power Mode) so it can check for updates.'
      : 'This device doesn’t allow the app to check for updates in the background.',
};

function NotificationsSection() {
  const { baseUrl, user } = useSession();
  const [status, setStatus] = useState<IssueUpdatesStatus | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(() => {
    getIssueUpdatesStatus(baseUrl)
      .then(setStatus)
      .catch(() => setStatus('unavailable'));
  }, [baseUrl]);

  // Re-check when coming back from the system settings.
  useEffect(() => {
    refresh();
    const sub = AppState.addEventListener('change', (state) => state === 'active' && refresh());
    return () => sub.remove();
  }, [refresh]);

  if (Platform.OS !== 'ios' && Platform.OS !== 'android') return null;

  const toggle = async (on: boolean) => {
    setBusy(true);
    try {
      if (on) {
        const next = await enableIssueUpdates({ baseUrl, userId: user.id });
        setStatus(next);
        if (next === 'blocked') {
          Alert.alert(
            'Notifications Are Off',
            'Allow notifications for this app in Settings to get issue updates.',
            [
              { text: 'Not Now', style: 'cancel' },
              { text: 'Open Settings', onPress: () => void Linking.openSettings() },
            ],
          );
        }
      } else {
        await disableIssueUpdates();
        setStatus('off');
      }
    } catch (error) {
      Alert.alert('Could Not Change Notifications', (error as Error).message);
      refresh();
    } finally {
      setBusy(false);
    }
  };

  const checkNow = async () => {
    try {
      const shown = await checkForIssueUpdates();
      if (shown === 0) Alert.alert('No New Updates');
    } catch (error) {
      Alert.alert('Check Failed', (error as Error).message);
    }
  };

  const enabled = status === 'on' || status === 'blocked';
  return (
    <FieldGroup.Section title="Notifications">
      <Switch
        label="Issue Updates"
        value={enabled}
        onValueChange={(on) => void toggle(on)}
        disabled={busy || status === null || status === 'unavailable'}
      />
      {status === 'blocked' || status === 'unavailable' ? (
        <Button variant="text" label="Open Settings" onPress={() => void Linking.openSettings()} />
      ) : null}
      {/* Background tasks can't be forced on demand; run the same check directly to test it. */}
      {__DEV__ && status === 'on' ? (
        <Button variant="text" label="Check Now (Debug)" onPress={() => void checkNow()} />
      ) : null}
      {status ? (
        <FieldGroup.SectionFooter>
          <FootnoteText>{NOTIFICATIONS_FOOTER[status]}</FootnoteText>
        </FieldGroup.SectionFooter>
      ) : null}
    </FieldGroup.Section>
  );
}
