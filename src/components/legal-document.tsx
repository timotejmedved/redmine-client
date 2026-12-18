import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { Fragment } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Spacing, usePalette } from '@/constants/theme';
import { formatDate } from '@/lib/format';
import type { LegalBlock, LegalDocument } from '@/lib/legal';

const LINK = /(https?:\/\/[^\s)]+|[\w.+-]+@[\w-]+(?:\.[\w-]+)+)/g;

function openLink(target: string) {
  if (target.includes('@') && !target.startsWith('http')) {
    void Linking.openURL(`mailto:${target}`).catch(() => {});
  } else {
    void WebBrowser.openBrowserAsync(target);
  }
}

/** Body text with tappable URLs and email addresses. */
function Linkified({ text }: { text: string }) {
  const palette = usePalette();
  const parts = text.split(LINK);
  return (
    <Text style={[styles.body, { color: palette.label }]} selectable>
      {parts.map((part, i) =>
        // split() with a capture group puts matches at odd indexes.
        i % 2 === 1 ? (
          <Text
            key={i}
            style={{ color: palette.tint }}
            accessibilityRole="link"
            onPress={() => openLink(part.replace(/[.,;]$/, ''))}>
            {part}
          </Text>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        ),
      )}
    </Text>
  );
}

function Block({ block }: { block: LegalBlock }) {
  const palette = usePalette();
  if (typeof block === 'string') return <Linkified text={block} />;
  return (
    <View style={styles.bullets}>
      {block.bullets.map((item, i) => (
        <View key={i} style={styles.bulletRow}>
          <Text style={[styles.body, { color: palette.secondaryLabel }]}>{'•'}</Text>
          <View style={styles.bulletText}>
            <Linkified text={item} />
          </View>
        </View>
      ))}
    </View>
  );
}

export function LegalDocumentView({ document }: { document: LegalDocument }) {
  const palette = usePalette();
  return (
    <ScrollView
      style={{ backgroundColor: palette.background }}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={styles.content}>
      <Text style={[styles.meta, { color: palette.secondaryLabel }]}>
        {`Effective ${formatDate(document.effectiveDate)}`}
      </Text>
      {document.sections.map((section) => (
        <View key={section.heading} style={styles.section}>
          <Text style={[styles.heading, { color: palette.label }]} accessibilityRole="header">
            {section.heading}
          </Text>
          {section.body.map((block, i) => (
            <Block key={i} block={block} />
          ))}
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.four, paddingBottom: Spacing.six * 2, gap: Spacing.five },
  meta: { fontSize: 13 },
  section: { gap: Spacing.two },
  heading: { fontSize: 20, fontWeight: '600' },
  body: { fontSize: 16, lineHeight: 22 },
  bullets: { gap: Spacing.one },
  bulletRow: { flexDirection: 'row', gap: Spacing.two },
  bulletText: { flex: 1 },
});
