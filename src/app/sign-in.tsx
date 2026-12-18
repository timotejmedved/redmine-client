import { Button, FieldGroup, Host, Picker, TextInput } from '@expo/ui';
import * as Haptics from 'expo-haptics';
import { Stack } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';

import { FootnoteText } from '@/components/form';
import { useAuth } from '@/lib/auth';

type Method = 'apiKey' | 'password';

export default function SignInScreen() {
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
      await signIn(
        method === 'apiKey'
          ? { kind: 'apiKey', baseUrl, apiKey }
          : { kind: 'password', baseUrl, username, password },
      );
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (error) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert('Sign In Failed', (error as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Stack.Title large>Redmine</Stack.Title>
      <Host style={{ flex: 1 }}>
        <FieldGroup>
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
              label={busy ? 'Signing In…' : 'Sign In'}
              onPress={() => void submit()}
              disabled={!canSubmit || busy}
            />
          </FieldGroup.Section>
        </FieldGroup>
      </Host>
    </>
  );
}
