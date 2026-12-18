import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type ColorValue } from 'react-native';

import { PressableRow } from '@/components/pressable-row';
import { Spacing, usePalette } from '@/constants/theme';
import { KIND_ICONS, fileKind, type PendingUpload } from '@/lib/attachments';
import { useSession } from '@/lib/auth';
import { formatBytes, formatDateTime, timeAgo } from '@/lib/format';
import type { Attachment } from '@/lib/redmine/types';

const THUMB = 44;
/** Above this, a full image is too heavy to use as a thumbnail when the server can't make one. */
const MAX_FULL_IMAGE_THUMB = 1.5 * 1024 * 1024;

/** Thumbnail for images, a file-type icon for everything else (or when the image won't load). */
export function AttachmentThumb({
  attachment,
  localUri,
}: {
  attachment: Pick<Attachment, 'id' | 'filename' | 'filesize' | 'content_type' | 'thumbnail_url'>;
  /** A local file, for uploads that aren't on the server yet. */
  localUri?: string;
}) {
  const { client } = useSession();
  const palette = usePalette();
  const kind = fileKind(attachment.filename, attachment.content_type);

  // Try the server thumbnail, then the full image if it's small, then fall back to the icon.
  const candidates: string[] = [];
  if (kind === 'image') {
    if (localUri) candidates.push(localUri);
    else {
      if (attachment.thumbnail_url) candidates.push(client.attachmentThumbnailUrl(attachment, THUMB * 3));
      if (attachment.filesize <= MAX_FULL_IMAGE_THUMB) candidates.push(client.attachmentUrl(attachment));
    }
  }
  const [failed, setFailed] = useState(0);
  const uri = candidates[failed];

  return (
    <View style={[styles.thumb, { backgroundColor: palette.fill }]}>
      {uri ? (
        <Image
          source={localUri ? { uri } : { uri, headers: client.authHeaders }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          transition={150}
          recyclingKey={`${attachment.id}-${failed}`}
          onError={() => setFailed((n) => n + 1)}
          accessibilityIgnoresInvertColors
        />
      ) : (
        <SymbolView name={KIND_ICONS[kind]} size={22} tintColor={palette.tint} />
      )}
    </View>
  );
}

/**
 * An issue attachment. Tapping previews it (`progress` shows while it downloads);
 * long-pressing opens `onLongPress`, e.g. a menu with Delete.
 */
export function AttachmentRow({
  attachment,
  progress,
  busy,
  onPress,
  onLongPress,
  onDelete,
}: {
  attachment: Attachment;
  progress?: number;
  /** Shows a spinner and disables the row, e.g. while deleting. */
  busy?: boolean;
  onPress: () => void;
  onLongPress?: () => void;
  /** Exposed to screen readers as a custom action. */
  onDelete?: () => void;
}) {
  const palette = usePalette();
  const loading = progress !== undefined || busy;

  return (
    <PressableRow
      accessibilityRole="button"
      accessibilityLabel={`${attachment.filename}, ${formatBytes(attachment.filesize)}`}
      accessibilityHint="Opens a preview"
      accessibilityState={{ busy: loading, disabled: busy }}
      accessibilityActions={onDelete ? [{ name: 'delete', label: 'Delete' }] : undefined}
      onAccessibilityAction={(e) => e.nativeEvent.actionName === 'delete' && onDelete?.()}
      disabled={busy}
      onPress={onPress}
      onLongPress={onLongPress}
      contentStyle={[styles.row, { backgroundColor: palette.cell }, busy && styles.dimmed]}>
      <AttachmentThumb attachment={attachment} />
      <View style={styles.text}>
        <Text style={[styles.title, { color: palette.label }]} numberOfLines={1} ellipsizeMode="middle">
          {attachment.filename}
        </Text>
        <Text
          style={[styles.subtitle, { color: palette.secondaryLabel }]}
          numberOfLines={1}
          accessibilityLabel={`${attachment.author.name}, ${formatDateTime(attachment.created_on)}`}>
          {formatBytes(attachment.filesize)} · {attachment.author.name} · {timeAgo(attachment.created_on)}
        </Text>
        {attachment.description ? (
          <Text style={[styles.subtitle, { color: palette.secondaryLabel }]} numberOfLines={2}>
            {attachment.description}
          </Text>
        ) : null}
      </View>
      {loading ? (
        <ProgressLabel progress={progress ?? 0} />
      ) : (
        <SymbolView
          name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
          size={13}
          weight="semibold"
          tintColor={palette.tertiaryLabel}
        />
      )}
    </PressableRow>
  );
}

/** A file being uploaded to (or that failed to upload to) an issue. */
export function UploadRow({
  upload,
  onRetry,
  onRemove,
}: {
  upload: PendingUpload;
  onRetry?: () => void;
  onRemove?: () => void;
}) {
  const palette = usePalette();
  return (
    <View style={[styles.row, { backgroundColor: palette.cell }]}>
      <AttachmentThumb
        attachment={{ id: 0, filename: upload.name, filesize: upload.size, content_type: upload.mimeType }}
        localUri={upload.uri}
      />
      <View style={styles.text}>
        <Text style={[styles.title, { color: palette.label }]} numberOfLines={1} ellipsizeMode="middle">
          {upload.name}
        </Text>
        <Text
          style={[styles.subtitle, { color: upload.error ? palette.red : palette.secondaryLabel }]}
          numberOfLines={2}>
          {upload.error ?? (upload.token ? 'Attaching…' : `Uploading · ${formatBytes(upload.size)}`)}
        </Text>
      </View>
      {upload.error ? (
        <View style={styles.actions}>
          {onRetry ? <TextButton label="Retry" onPress={onRetry} color={palette.tint} /> : null}
          {onRemove ? <TextButton label="Remove" onPress={onRemove} color={palette.red} /> : null}
        </View>
      ) : (
        <ProgressLabel progress={upload.progress} />
      )}
    </View>
  );
}

function ProgressLabel({ progress }: { progress: number }) {
  const palette = usePalette();
  // Before the first byte (or once sent, while the server responds) show a spinner.
  if (progress <= 0 || progress >= 1) return <ActivityIndicator color={palette.secondaryLabel} />;
  return (
    <Text style={[styles.percent, { color: palette.secondaryLabel }]}>
      {Math.round(progress * 100)}%
    </Text>
  );
}

function TextButton({ label, onPress, color }: { label: string; onPress: () => void; color: ColorValue }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} hitSlop={8}>
      {({ pressed }) => (
        <Text style={[styles.action, { color, opacity: pressed ? 0.5 : 1 }]}>
          {label}
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.two + 2,
    minHeight: 60,
  },
  thumb: {
    width: THUMB,
    height: THUMB,
    borderRadius: 8,
    borderCurve: 'continuous',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1, gap: 2 },
  title: { fontSize: 16, fontWeight: '500' },
  subtitle: { fontSize: 13 },
  percent: { fontSize: 13, fontVariant: ['tabular-nums'], minWidth: 36, textAlign: 'right' },
  actions: { flexDirection: 'row', gap: Spacing.three },
  dimmed: { opacity: 0.5 },
  action: { fontSize: 15, fontWeight: '500' },
});
