import { Stack } from 'expo-router';

import { LegalDocumentView } from '@/components/legal-document';
import { legalNotice } from '@/lib/legal';

export default function LegalNoticeScreen() {
  return (
    <>
      <Stack.Title>Legal Notice</Stack.Title>
      <LegalDocumentView document={legalNotice()} />
    </>
  );
}
