/**
 * Rewrites URLs the system opens the app with into app routes. Handles:
 *
 * - redmineclient://issues/123 (also from the timer's Live Activity and widget)
 * - redmineclient://new-issue and redmineclient://log-time (widget and quick actions)
 * - any http(s) link to /issues/123, should one reach the app
 *
 * Everything else passes through unchanged, so expo-router resolves it as usual.
 * This must never throw: a crash here would crash the app on launch.
 */
export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  try {
    const issue = /(?:^|[/:])issues?\/(\d+)(?:[/?#.]|$)/.exec(path);
    if (issue) return `/(issues)/issue/${issue[1]}`;
    if (/(?:^|[/:])new-issue(?:[/?#]|$)/.test(path)) return '/new-issue';
    if (/(?:^|[/:])log-time(?:[/?#]|$)/.test(path)) return '/log-time';
    return path;
  } catch {
    return path;
  }
}
