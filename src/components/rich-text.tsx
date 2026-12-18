import { Image } from 'expo-image';
import { router } from 'expo-router';
import { memo, useMemo, useState, type ReactNode } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type TextStyle,
} from 'react-native';

import { Spacing, usePalette } from '@/constants/theme';
import { useAttachmentPreview } from '@/lib/attachments';
import { useSession } from '@/lib/auth';
import { absoluteUrl, useOpenLink } from '@/lib/links';
import { useTabHref } from '@/lib/navigation';
import type { Attachment } from '@/lib/redmine/types';
import { inlineText, parseRichText, type Block, type Inline } from '@/lib/rich-text';

type Props = {
  text: string;
  /** The issue's attachments, so images and attachment: links can point at them. */
  attachments?: Attachment[];
  /** Base text size; headings and code scale from it. */
  fontSize?: number;
};

const MONO = Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' });

/** Renders a Redmine description or comment (Textile or Markdown) as native text. */
export const RichText = memo(function RichText({ text, attachments, fontSize = 16 }: Props) {
  const blocks = useMemo(() => parseRichText(text.trim()), [text]);
  const href = useTabHref();
  const openLink = useOpenLink();
  const preview = useAttachmentPreview();
  const actions: Actions = {
    openLink,
    openIssue: (id) => router.push(href.issue(id)),
    openAttachment: (a) => void preview.open(a),
  };
  return (
    <View style={styles.root}>
      <Blocks blocks={blocks} attachments={attachments} fontSize={fontSize} actions={actions} />
    </View>
  );
});

type Actions = {
  openLink: (href: string) => void;
  openIssue: (id: number) => void;
  openAttachment: (attachment: Attachment) => void;
};

/** Passed down the tree, so hooks run once per text rather than once per word. */
type Ctx = { attachments?: Attachment[]; fontSize: number; actions: Actions };

function Blocks({ blocks, ...ctx }: { blocks: Block[] } & Ctx) {
  return blocks.map((block, i) => <BlockView key={i} block={block} {...ctx} />);
}

function BlockView({ block, ...ctx }: { block: Block } & Ctx) {
  const palette = usePalette();
  const base: TextStyle = {
    fontSize: ctx.fontSize,
    lineHeight: Math.round(ctx.fontSize * 1.42),
    color: palette.label,
  };

  switch (block.type) {
    case 'paragraph':
      return <Paragraph nodes={block.children} style={base} {...ctx} />;
    case 'heading': {
      const size = ctx.fontSize + Math.max(0, 8 - block.level * 2);
      return (
        <Text
          accessibilityRole="header"
          selectable
          style={[base, { fontSize: size, lineHeight: Math.round(size * 1.3), fontWeight: '700' }]}>
          <Inlines nodes={block.children} {...ctx} />
        </Text>
      );
    }
    case 'code':
      return (
        <ScrollView
          horizontal
          style={[styles.codeBlock, { backgroundColor: palette.fill }]}
          contentContainerStyle={styles.codeContent}>
          <Text selectable style={[styles.code, { color: palette.label, fontSize: ctx.fontSize - 2 }]}>
            {block.text}
          </Text>
        </ScrollView>
      );
    case 'quote':
      return (
        <View style={[styles.quote, { borderLeftColor: palette.separator }]}>
          <Blocks blocks={block.children} {...ctx} />
        </View>
      );
    case 'list': {
      // Number ordered items per depth, restarting when a shallower item interrupts.
      const counters: number[] = [];
      return (
        <View style={styles.list}>
          {block.items.map((item, i) => {
            counters.length = item.depth + 1;
            counters[item.depth] = (counters[item.depth] ?? 0) + 1;
            const marker = item.ordered ? `${counters[item.depth]}.` : item.depth % 2 ? '◦' : '•';
            return (
              <View key={i} style={[styles.listItem, { paddingLeft: item.depth * 18 }]}>
                <Text style={[base, styles.marker, { color: palette.secondaryLabel }]}>{marker}</Text>
                <View style={styles.listText}>
                  <Paragraph nodes={item.children} style={base} {...ctx} />
                </View>
              </View>
            );
          })}
        </View>
      );
    }
    case 'table':
      return (
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={[styles.table, { borderColor: palette.separator }]}>
            {block.rows.map((row, r) => (
              <View
                key={r}
                style={[
                  styles.tableRow,
                  r > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: palette.separator },
                  row.header && { backgroundColor: palette.fill },
                ]}>
                {row.cells.map((cell, c) => (
                  <View
                    key={c}
                    style={[
                      styles.cell,
                      c > 0 && { borderLeftWidth: StyleSheet.hairlineWidth, borderColor: palette.separator },
                    ]}>
                    <Text selectable style={[base, row.header && styles.bold, { fontSize: ctx.fontSize - 1 }]}>
                      <Inlines nodes={cell} {...ctx} />
                    </Text>
                  </View>
                ))}
              </View>
            ))}
          </View>
        </ScrollView>
      );
    case 'rule':
      return <View style={[styles.rule, { backgroundColor: palette.separator }]} />;
  }
}

/** Text runs as one selectable Text; images break out as their own views. */
function Paragraph({ nodes, style, ...ctx }: { nodes: Inline[]; style: TextStyle } & Ctx) {
  const parts: ReactNode[] = [];
  let run: Inline[] = [];
  const flushRun = () => {
    // Drop line breaks left dangling next to an image.
    while (run[0]?.type === 'break') run.shift();
    while (run[run.length - 1]?.type === 'break') run.pop();
    if (run.length && inlineText(run).trim()) {
      parts.push(
        <Text key={parts.length} selectable style={style}>
          <Inlines nodes={run} {...ctx} />
        </Text>,
      );
    }
    run = [];
  };
  for (const node of nodes) {
    if (node.type === 'image') {
      flushRun();
      parts.push(<InlineImage key={parts.length} src={node.src} alt={node.alt} {...ctx} />);
    } else {
      run.push(node);
    }
  }
  flushRun();
  return parts.length === 1 ? parts[0] : <View style={styles.root}>{parts}</View>;
}

function Inlines({ nodes, ...ctx }: { nodes: Inline[] } & Ctx) {
  return nodes.map((node, i) => <InlineView key={i} node={node} {...ctx} />);
}

function InlineView({ node, ...ctx }: { node: Inline } & Ctx) {
  const palette = usePalette();
  const { openLink, openIssue, openAttachment } = ctx.actions;
  const link = { color: palette.tint };

  switch (node.type) {
    case 'text':
      return node.text;
    case 'break':
      return '\n';
    case 'strong':
      return (
        <Text style={styles.bold}>
          <Inlines nodes={node.children} {...ctx} />
        </Text>
      );
    case 'em':
      return (
        <Text style={styles.italic}>
          <Inlines nodes={node.children} {...ctx} />
        </Text>
      );
    case 'strike':
      return (
        <Text style={styles.strike}>
          <Inlines nodes={node.children} {...ctx} />
        </Text>
      );
    case 'code':
      return (
        <Text style={[styles.code, { fontSize: ctx.fontSize - 2, backgroundColor: palette.fill }]}>
          {` ${node.text} `}
        </Text>
      );
    case 'issue':
      return (
        <Text
          accessibilityRole="link"
          style={link}
          onPress={() => openIssue(node.id)}>
          {node.text}
        </Text>
      );
    case 'link':
      return (
        <Text accessibilityRole="link" style={link} onPress={() => openLink(node.href)}>
          <Inlines nodes={node.children} {...ctx} />
        </Text>
      );
    case 'attachment': {
      const attachment = findAttachment(ctx.attachments, node.name);
      if (!attachment) return node.text;
      return (
        <Text accessibilityRole="link" style={link} onPress={() => openAttachment(attachment)}>
          {node.text}
        </Text>
      );
    }
    case 'image':
      // Images inside headings and table cells: show their name rather than nothing.
      return node.alt || node.src;
  }
}

function findAttachment(attachments: Attachment[] | undefined, name: string) {
  if (!attachments?.length) return undefined;
  const wanted = safeDecode(name).toLowerCase();
  // Redmine resolves to the newest attachment with the name.
  return [...attachments]
    .reverse()
    .find((a) => a.filename.toLowerCase() === wanted);
}

function safeDecode(text: string) {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

/**
 * An image from the text. Names without a path are the issue's attachments, which
 * need the API key to load; other images load from wherever they point.
 */
function InlineImage({ src, alt, attachments, actions }: { src: string; alt: string } & Ctx) {
  const { client } = useSession();
  const palette = usePalette();
  const [aspect, setAspect] = useState<number>();
  const [failed, setFailed] = useState(false);

  const attachment = /^[a-z]+:|^\//i.test(src) ? undefined : findAttachment(attachments, src);
  const uri = attachment ? client.attachmentUrl(attachment) : absoluteUrl(src, client.baseUrl);
  // Send the API key only to the Redmine server itself.
  const sameServer = uri.startsWith(`${client.baseUrl}/`);

  if (failed) {
    return (
      <Text style={{ color: palette.secondaryLabel, fontStyle: 'italic' }}>
        {`[Image: ${alt || attachment?.filename || src}]`}
      </Text>
    );
  }

  return (
    <Pressable
      accessibilityRole="imagebutton"
      accessibilityLabel={alt || attachment?.filename || 'Image'}
      onPress={() => (attachment ? actions.openAttachment(attachment) : actions.openLink(uri))}>
      <Image
        source={{ uri, headers: sameServer ? client.authHeaders : undefined }}
        style={[
          styles.image,
          { aspectRatio: aspect ?? 4 / 3, backgroundColor: aspect ? undefined : palette.fill },
        ]}
        contentFit="contain"
        transition={150}
        onLoad={(e) => {
          const { width, height } = e.source;
          if (width > 0 && height > 0) setAspect(Math.max(0.3, width / height));
        }}
        onError={() => setFailed(true)}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { gap: Spacing.two },
  bold: { fontWeight: '700' },
  italic: { fontStyle: 'italic' },
  strike: { textDecorationLine: 'line-through' },
  code: { fontFamily: MONO },
  codeBlock: { borderRadius: 8, borderCurve: 'continuous' },
  codeContent: { padding: Spacing.three },
  quote: { borderLeftWidth: 3, paddingLeft: Spacing.three, gap: Spacing.two },
  list: { gap: Spacing.one },
  listItem: { flexDirection: 'row', gap: Spacing.two },
  marker: { minWidth: 16, textAlign: 'right' },
  listText: { flex: 1 },
  table: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 8, overflow: 'hidden' },
  tableRow: { flexDirection: 'row' },
  cell: { paddingHorizontal: Spacing.two, paddingVertical: Spacing.one, minWidth: 64, maxWidth: 260 },
  rule: { height: StyleSheet.hairlineWidth, marginVertical: Spacing.one },
  image: { width: '100%', borderRadius: 8, maxHeight: 420 },
});
