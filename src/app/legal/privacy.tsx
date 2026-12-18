import { Stack } from 'expo-router';

import { LegalDocumentView } from '@/components/legal-document';
import { privacyPolicy } from '@/lib/legal';

export default function PrivacyPolicyScreen() {
  return (
    <>
      <Stack.Title>Privacy Policy</Stack.Title>
      <LegalDocumentView document={privacyPolicy()} />
    </>
  );
}
