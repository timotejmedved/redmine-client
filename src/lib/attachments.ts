import { File } from 'expo-file-system';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useRef, useState } from 'react';
import { ActionSheetIOS, Alert, Linking, Platform } from 'react-native';
import type { SymbolViewProps } from 'expo-symbols';

import { useSession } from './auth';
import type { Attachment, UploadToken } from './redmine/types';

// ─── Kinds & icons ───────────────────────────────────────────────────────────

export type FileKind = 'image' | 'video' | 'audio' | 'pdf' | 'archive' | 'sheet' | 'slides' | 'text' | 'other';

const EXTENSIONS: Record<string, FileKind> = {
  png: 'image', jpg: 'image', jpeg: 'image', gif: 'image', webp: 'image', heic: 'image', bmp: 'image', svg: 'image',
  mp4: 'video', mov: 'video', m4v: 'video', webm: 'video', avi: 'video', mkv: 'video',
  mp3: 'audio', m4a: 'audio', wav: 'audio', aac: 'audio', ogg: 'audio', flac: 'audio',
  pdf: 'pdf',
  zip: 'archive', gz: 'archive', tgz: 'archive', rar: 'archive', '7z': 'archive', tar: 'archive',
  xls: 'sheet', xlsx: 'sheet', csv: 'sheet', numbers: 'sheet', ods: 'sheet',
  ppt: 'slides', pptx: 'slides', key: 'slides', odp: 'slides',
  txt: 'text', md: 'text', log: 'text', json: 'text', xml: 'text', yml: 'text', yaml: 'text',
  doc: 'text', docx: 'text', rtf: 'text', pages: 'text', odt: 'text',
};

export function fileKind(filename: string, contentType?: string | null): FileKind {
  const type = contentType?.toLowerCase() ?? '';
  if (type.startsWith('image/')) return 'image';
  if (type.startsWith('video/')) return 'video';
  if (type.startsWith('audio/')) return 'audio';
  if (type === 'application/pdf') return 'pdf';
  const ext = /\.([^.]+)$/.exec(filename)?.[1]?.toLowerCase();
  return (ext && EXTENSIONS[ext]) || (type.startsWith('text/') ? 'text' : 'other');
}

export const KIND_ICONS: Record<FileKind, SymbolViewProps['name']> = {
  image: { ios: 'photo', android: 'image', web: 'image' },
  video: { ios: 'film', android: 'movie', web: 'movie' },
  audio: { ios: 'waveform', android: 'audio_file', web: 'audio_file' },
  pdf: { ios: 'doc.richtext', android: 'picture_as_pdf', web: 'picture_as_pdf' },
  archive: { ios: 'doc.zipper', android: 'folder_zip', web: 'folder_zip' },
  sheet: { ios: 'tablecells', android: 'table_chart', web: 'table_chart' },
  slides: { ios: 'rectangle.on.rectangle.angled', android: 'slideshow', web: 'slideshow' },
  text: { ios: 'doc.text', android: 'description', web: 'description' },
  other: { ios: 'doc', android: 'draft', web: 'draft' },
};

// ─── Picking ─────────────────────────────────────────────────────────────────

export type PickedFile = { file: File; name: string; mimeType?: string; size: number };

type Source = 'library' | 'camera' | 'files';

function chooseSource(): Promise<Source | null> {
  // Web has no camera roll or action sheet: go straight to the browser's file picker.
  if (Platform.OS === 'web') return Promise.resolve('files');
  return new Promise((resolve) => {
    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        {
          options: ['Photo Library', 'Take Photo', 'Choose File', 'Cancel'],
          cancelButtonIndex: 3,
        },
        (i) => resolve((['library', 'camera', 'files'] as const)[i] ?? null),
      );
    } else {
      Alert.alert(
        'Add Attachment',
        undefined,
        [
          { text: 'Files', onPress: () => resolve('files') },
          { text: 'Camera', onPress: () => resolve('camera') },
          { text: 'Photos', onPress: () => resolve('library') },
        ],
        { cancelable: true, onDismiss: () => resolve(null) },
      );
    }
  });
}

function extensionFor(mimeType?: string) {
  const sub = mimeType?.split('/')[1]?.toLowerCase();
  if (!sub) return 'jpg';
  if (sub === 'jpeg') return 'jpg';
  if (sub === 'quicktime') return 'mov';
  return sub;
}

function fromImagePicker(result: ImagePicker.ImagePickerResult): PickedFile[] {
  if (result.canceled) return [];
  return result.assets.map((asset, i) => {
    const file = new File(asset.uri);
    const prefix = asset.type === 'video' ? 'video' : 'photo';
    let name =
      asset.fileName ||
      `${prefix}-${new Date().toISOString().replace(/[:.]/g, '-')}${i ? `-${i}` : ''}.${extensionFor(asset.mimeType)}`;
    // iOS keeps the original name (IMG_0001.HEIC) after converting to JPEG; use the real extension.
    if (file.extension && !name.toLowerCase().endsWith(file.extension.toLowerCase())) {
      name = name.replace(/\.[^.]*$/, '') + file.extension;
    }
    return {
      file,
      name,
      mimeType: asset.mimeType ?? (file.type || undefined),
      size: asset.fileSize ?? file.size,
    };
  });
}

async function pickFrom(source: Source): Promise<PickedFile[]> {
  if (source === 'files') {
    const result = await File.pickFileAsync({ multipleFiles: true });
    if (result.canceled) return [];
    return result.result.map((file) => ({
      file,
      name: file.name,
      mimeType: file.type || undefined,
      size: file.size,
    }));
  }

  if (source === 'camera') {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        'Camera Access Needed',
        'Allow camera access in Settings to take photos for attachments.',
        permission.canAskAgain
          ? [{ text: 'OK' }]
          : [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Open Settings', onPress: () => void Linking.openSettings() },
            ],
      );
      return [];
    }
    // quality < 1 makes iOS hand back a JPEG instead of HEIC, which browsers can show.
    return fromImagePicker(await ImagePicker.launchCameraAsync({ mediaTypes: 'images', quality: 0.8 }));
  }

  return fromImagePicker(
    await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images', 'videos'],
      allowsMultipleSelection: true,
      quality: 0.8,
    }),
  );
}

/** Asks where to attach from (photos, camera, files) and returns what was picked. */
export async function pickAttachments(): Promise<PickedFile[]> {
  const source = await chooseSource();
  if (!source) return [];
  try {
    return await pickFrom(source);
  } catch (error) {
    Alert.alert('Could Not Add Attachment', (error as Error).message);
    return [];
  }
}

// ─── Uploading ───────────────────────────────────────────────────────────────

export type PendingUpload = {
  key: string;
  name: string;
  size: number;
  mimeType?: string;
  /** Local file, for previews. */
  uri: string;
  /** 0–1 while uploading. */
  progress: number;
  token?: UploadToken;
  error?: string;
};

let nextKey = 0;

/**
 * Files picked for an issue, uploaded as soon as they're picked so saving is quick.
 * Redmine returns a token per upload; pass `tokens` as `uploads` when saving.
 */
export function useUploads() {
  const { client } = useSession();
  const [items, setItems] = useState<PendingUpload[]>([]);
  const files = useRef(new Map<string, PickedFile>());
  const aborts = useRef(new Map<string, AbortController>());

  // Stop in-flight uploads when the screen goes away (e.g. a cancelled sheet).
  useEffect(() => {
    const controllers = aborts.current;
    return () => controllers.forEach((c) => c.abort());
  }, []);

  const patch = (key: string, changes: Partial<PendingUpload>) =>
    setItems((list) => list.map((item) => (item.key === key ? { ...item, ...changes } : item)));

  async function upload(key: string): Promise<PendingUpload | undefined> {
    const picked = files.current.get(key);
    if (!picked) return undefined;
    const controller = new AbortController();
    aborts.current.set(key, controller);
    patch(key, { progress: 0, error: undefined });
    let lastPercent = 0;
    try {
      const token = await client.uploadFile(picked.file, picked.name, picked.mimeType, {
        signal: controller.signal,
        onProgress: (fraction) => {
          // Progress events arrive per chunk; re-render only when the percentage moves.
          const percent = Math.floor(fraction * 100);
          if (percent !== lastPercent) {
            lastPercent = percent;
            patch(key, { progress: fraction });
          }
        },
      });
      patch(key, { progress: 1, token });
      return { ...toItem(key, picked), progress: 1, token };
    } catch (error) {
      if ((error as Error).name === 'AbortError') return undefined;
      const message = (error as Error).message;
      patch(key, { error: message });
      return { ...toItem(key, picked), error: message };
    } finally {
      aborts.current.delete(key);
    }
  }

  /** Picks files and uploads them; resolves with the finished uploads of this batch. */
  async function add(): Promise<PendingUpload[]> {
    const picked = await pickAttachments();
    if (!picked.length) return [];
    const keys = picked.map((p) => {
      const key = `upload-${++nextKey}`;
      files.current.set(key, p);
      return key;
    });
    setItems((list) => [...list, ...keys.map((key, i) => toItem(key, picked[i]))]);
    const results = await Promise.all(keys.map(upload));
    return results.filter((r): r is PendingUpload => r !== undefined);
  }

  function remove(...keys: string[]) {
    for (const key of keys) {
      aborts.current.get(key)?.abort();
      files.current.delete(key);
    }
    setItems((list) => list.filter((item) => !keys.includes(item.key)));
  }

  return {
    items,
    add,
    remove,
    /** Uploads a failed file again; resolves with its new state. */
    retry: upload,
    tokens: items.flatMap((item) => (item.token ? [item.token] : [])),
    isUploading: items.some((item) => !item.token && !item.error),
    hasErrors: items.some((item) => item.error),
  };
}

function toItem(key: string, picked: PickedFile): PendingUpload {
  return {
    key,
    name: picked.name,
    size: picked.size,
    mimeType: picked.mimeType,
    uri: picked.file.uri,
    progress: 0,
  };
}

// ─── Actions ─────────────────────────────────────────────────────────────────

/** Long-press menu for an attachment: an action sheet on iOS, a dialog elsewhere. */
export function showAttachmentMenu(
  attachment: Attachment,
  actions: { onPreview: () => void; onDelete: () => void },
) {
  if (Platform.OS === 'ios') {
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title: attachment.filename,
        options: ['Preview', 'Delete Attachment', 'Cancel'],
        destructiveButtonIndex: 1,
        cancelButtonIndex: 2,
      },
      (i) => (i === 0 ? actions.onPreview() : i === 1 ? actions.onDelete() : undefined),
    );
  } else {
    Alert.alert(
      attachment.filename,
      undefined,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: actions.onDelete },
        { text: 'Preview', onPress: actions.onPreview },
      ],
      { cancelable: true },
    );
  }
}

/** Asks before deleting; resolves true when the user confirms. */
export function confirmDeleteAttachment(attachment: Attachment): Promise<boolean> {
  return new Promise((resolve) => {
    Alert.alert(
      'Delete Attachment?',
      `“${attachment.filename}” will be removed from the issue for everyone. This can’t be undone.`,
      [
        { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
        { text: 'Delete', style: 'destructive', onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
}

// ─── Previewing ──────────────────────────────────────────────────────────────

/**
 * Opens attachments in the system viewer: Quick Look on iOS, a matching app on
 * Android. Files are downloaded to the cache first; `progress` tracks that by id.
 */
export function useAttachmentPreview() {
  const { client } = useSession();
  const [progress, setProgress] = useState<Record<number, number>>({});
  const active = useRef(new Set<number>());

  async function open(attachment: Attachment) {
    const url = client.attachmentUrl(attachment);
    if (Platform.OS === 'web') {
      await WebBrowser.openBrowserAsync(url);
      return;
    }
    if (active.current.has(attachment.id)) return;
    active.current.add(attachment.id);
    const set = (value: number | undefined) =>
      setProgress((p) => {
        const next = { ...p };
        if (value === undefined) delete next[attachment.id];
        else next[attachment.id] = value;
        return next;
      });

    set(0);
    let lastPercent = 0;
    try {
      const file = await client.downloadAttachment(attachment, {
        onProgress: (fraction) => {
          const percent = Math.floor(fraction * 100);
          if (percent !== lastPercent) {
            lastPercent = percent;
            set(fraction);
          }
        },
      });
      const mimeType = attachment.content_type || undefined;
      if (await file.canPreview({ mimeType })) {
        void Haptics.selectionAsync();
        await file.preview({ title: attachment.filename, mimeType });
      } else {
        Alert.alert(
          'Can’t Preview File',
          `No app on this device can open ${attachment.filename}.`,
          [
            { text: 'OK', style: 'cancel' },
            { text: 'Open in Browser', onPress: () => void WebBrowser.openBrowserAsync(url) },
          ],
        );
      }
    } catch (error) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert('Could Not Open Attachment', (error as Error).message);
    } finally {
      active.current.delete(attachment.id);
      set(undefined);
    }
  }

  return { open, progress };
}
