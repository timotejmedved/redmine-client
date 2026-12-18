import * as Application from 'expo-application';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Linking from 'expo-linking';
import { Alert, Platform } from 'react-native';

import { APP_INFO, filled } from '@/constants/app-info';

/** Marketing version of the installed binary, falling back to app.json in dev. */
export const appVersion =
  Application.nativeApplicationVersion ?? Constants.expoConfig?.version ?? '—';

/** Build number (CFBundleVersion / versionCode); null in Expo Go and on web. */
export const appBuild = Application.nativeBuildVersion;

/** "1.0.0 (42)" or "1.0.0". */
export const appVersionLabel = appBuild ? `${appVersion} (${appBuild})` : appVersion;

const supportEmail = filled(APP_INFO.support.email) ?? filled(APP_INFO.developer.email);

export const canContactSupport = !!supportEmail;

/**
 * Opens a support email with diagnostics the user can review before sending.
 * Deliberately leaves out the server address and account details.
 */
export async function contactSupport() {
  if (!supportEmail) return;
  const os = `${Platform.OS === 'ios' ? (Device.osName ?? 'iOS') : 'Android'} ${Device.osVersion ?? ''}`;
  const body = [
    '',
    '',
    '—',
    `${APP_INFO.appName} ${appVersionLabel}`,
    os.trim(),
    Device.modelName ?? undefined,
  ]
    .filter((line) => line !== undefined)
    .join('\n');
  const url = `mailto:${supportEmail}?subject=${encodeURIComponent(
    `${APP_INFO.appName} Support`,
  )}&body=${encodeURIComponent(body)}`;

  try {
    await Linking.openURL(url);
  } catch {
    // No mail app configured: show the address so it can be copied.
    Alert.alert('Contact Support', `Email us at ${supportEmail}`);
  }
}
