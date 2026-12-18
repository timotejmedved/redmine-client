// Hermes (React Native's JS engine) doesn't implement Intl.RelativeTimeFormat,
// so fall back to a simple English formatter when it's missing.
const relative: Pick<Intl.RelativeTimeFormat, 'format'> =
  typeof Intl.RelativeTimeFormat === 'function'
    ? new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' })
    : { format: formatRelativeFallback };

function formatRelativeFallback(value: number, unit: Intl.RelativeTimeFormatUnit): string {
  if (unit === 'day' && value === -1) return 'yesterday';
  if (unit === 'day' && value === 1) return 'tomorrow';
  const n = Math.abs(value);
  const label = `${n} ${unit}${n === 1 ? '' : 's'}`;
  return value < 0 ? `${label} ago` : `in ${label}`;
}
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });
const dateTimeFormat = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
});

const units: [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 365 * 24 * 3600],
  ['month', 30 * 24 * 3600],
  ['week', 7 * 24 * 3600],
  ['day', 24 * 3600],
  ['hour', 3600],
  ['minute', 60],
];

export function timeAgo(iso: string): string {
  const seconds = (new Date(iso).getTime() - Date.now()) / 1000;
  for (const [unit, size] of units) {
    if (Math.abs(seconds) >= size) return relative.format(Math.round(seconds / size), unit);
  }
  return 'just now';
}

export function formatDate(iso?: string | null) {
  if (!iso) return '—';
  // Redmine dates ("2026-12-18") have no time part; parse them as local dates.
  const date = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? new Date(`${iso}T00:00:00`) : new Date(iso);
  return dateFormat.format(date);
}

export function formatDateTime(iso: string) {
  return dateTimeFormat.format(new Date(iso));
}

export function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/** 1.5 → "1h 30m", 0.25 → "15m", 2 → "2h". */
export function formatHours(hours: number) {
  const minutes = Math.round(hours * 60);
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h && m) return `${h}h ${m}m`;
  if (h) return `${h}h`;
  return `${m}m`;
}

/** Stopwatch display: "4:05" under an hour, "1:04:05" after. */
export function formatElapsed(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

/** Hours for a time entry from elapsed milliseconds, at minute precision (at least 1 minute). */
export function elapsedToHours(ms: number) {
  const minutes = Math.max(1, Math.round(ms / 60_000));
  return Math.round((minutes / 60) * 100) / 100;
}

/**
 * Parses what people type for hours: "1.5", "1,5", "1:30", "1h 30m", "90m", "45 min".
 * Returns undefined for anything else or for values outside (0, max].
 */
export function parseHours(input: string, max = 24): number | undefined {
  const text = input.trim().toLowerCase().replace(',', '.');
  if (!text) return undefined;
  let hours: number | undefined;
  const clock = /^(\d+):([0-5]?\d)$/.exec(text);
  const units = /^(?:(\d+(?:\.\d+)?)\s*h(?:ours?|rs?)?)?\s*(?:(\d+)\s*m(?:in(?:utes?)?)?)?$/.exec(text);
  if (clock) hours = Number(clock[1]) + Number(clock[2]) / 60;
  else if (/^\d*\.?\d+$/.test(text)) hours = Number(text);
  else if (units && (units[1] || units[2])) hours = Number(units[1] ?? 0) + Number(units[2] ?? 0) / 60;
  if (hours === undefined || !Number.isFinite(hours) || hours <= 0 || hours > max) return undefined;
  return Math.round(hours * 100) / 100;
}

/** Local calendar date as Redmine expects it ("YYYY-MM-DD"). */
export function isoDate(date: Date) {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function addDays(date: Date, days: number) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

/** Monday of the week containing `date`, at local midnight. */
export function startOfWeek(date: Date) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  return addDays(d, -((d.getDay() + 6) % 7));
}

const dayFormat = new Intl.DateTimeFormat(undefined, {
  weekday: 'long',
  day: 'numeric',
  month: 'short',
});

/** "Today", "Yesterday" or e.g. "Monday, 15 Dec" for a "YYYY-MM-DD" date. */
export function formatDay(iso: string) {
  const today = new Date();
  if (iso === isoDate(today)) return 'Today';
  if (iso === isoDate(addDays(today, -1))) return 'Yesterday';
  return dayFormat.format(new Date(`${iso}T00:00:00`));
}
