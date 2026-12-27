import { Button, FieldGroup, Text } from '@expo/ui';
import { fillMaxWidth } from '@expo/ui/jetpack-compose/modifiers';
import {
  controlSize,
  frame,
  listRowBackground,
  listRowInsets,
} from '@expo/ui/swift-ui/modifiers';
import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { Alert, Platform } from 'react-native';

import { FootnoteText } from '@/components/form';
import { Picker } from '@/components/picker';
import { TextInput } from '@/components/text-input';
import { useAuth, type SignInResult } from '@/lib/auth';

type Method = 'apiKey' | 'password';

/**
 * A full-width prominent button that stands on the form background instead of
 * sitting as a row inside a card: no row background or insets on iOS, and
 * stretched to the row's width on Android.
 */
const primaryButtonModifiers =
  Platform.OS === 'ios'
    ? [
        controlSize('large'),
        listRowBackground('clear'),
        listRowInsets({ top: 0, leading: 0, bottom: 0, trailing: 0 }),
      ]
    : [fillMaxWidth()];

/**
 * Server address and credentials, as sections of a native form: render inside a
 * <FieldGroup>. Used to sign in and, while signed in, to add another account.
 */
export function SignInForm({ onSignedIn }: { onSignedIn?: (result: SignInResult) => void }) {
  const { signIn } = useAuth();
  const [method, setMethod] = useState<Method>('apiKey');
  const [baseUrl, setBaseUrl] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  const canSubmit =
    baseUrl.trim().length > 0 &&
    (method === 'apiKey' ? apiKey.trim().length > 0 : username.length > 0 && password.length > 0);

  async function submit() {
    if (!canSubmit || busy) return;
    setBusy(true);
    try {
      const result = await signIn(
        method === 'apiKey'
          ? { kind: 'apiKey', baseUrl, apiKey }
          : { kind: 'password', baseUrl, username, password },
      );
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onSignedIn?.(result);
    } catch (error) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert('Sign In Failed', (error as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <FieldGroup.Section title="Server">
        <TextInput
          placeholder="redmine.example.com"
          onChangeText={setBaseUrl}
          keyboardType="url"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="url"
          returnKeyType="next"
        />
      </FieldGroup.Section>

      <FieldGroup.Section title="Sign In With">
        <Picker<Method> selectedValue={method} onValueChange={setMethod}>
          <Picker.Item label="API Key" value="apiKey" />
          <Picker.Item label="Username & Password" value="password" />
        </Picker>

        {method === 'apiKey' ? (
          <TextInput
            key="apiKey"
            placeholder="API access key"
            onChangeText={setApiKey}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="go"
            onSubmitEditing={() => void submit()}
          />
        ) : (
          <>
            <TextInput
              key="username"
              placeholder="Username"
              onChangeText={setUsername}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="username"
              returnKeyType="next"
            />
            <TextInput
              key="password"
              placeholder="Password"
              onChangeText={setPassword}
              secureTextEntry
              autoComplete="current-password"
              returnKeyType="go"
              onSubmitEditing={() => void submit()}
            />
          </>
        )}
        <FieldGroup.SectionFooter>
          <FootnoteText>
            {method === 'apiKey'
              ? 'Find your key in Redmine under My account → API access key. The REST API must be enabled by your administrator.'
              : 'Your password is used once to fetch your API key and is never stored.'}
          </FootnoteText>
        </FieldGroup.SectionFooter>
      </FieldGroup.Section>

      <FieldGroup.Section>
        <Button
          onPress={() => void submit()}
          disabled={!canSubmit || busy}
          modifiers={primaryButtonModifiers}>
          <Text
            textStyle={{ fontWeight: '600' }}
            modifiers={Platform.OS === 'ios' ? [frame({ maxWidth: Infinity })] : undefined}>
            {busy ? 'Signing In…' : 'Sign In'}
          </Text>
        </Button>
        <FieldGroup.SectionFooter>
          <FootnoteText>
            Your credentials are sent only to your Redmine server and never to us.
          </FootnoteText>
        </FieldGroup.SectionFooter>
      </FieldGroup.Section>
    </>
  );
}
