import { Stack } from 'expo-router';

import { LegalDocumentView } from '@/components/legal-document';
import { termsOfUse } from '@/lib/legal';

export default function TermsOfUseScreen() {
  return (
    <>
      <Stack.Title>Terms of Use</Stack.Title>
      <LegalDocumentView document={termsOfUse()} />
    </>
  );
}
