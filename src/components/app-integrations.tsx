import { useNotificationTaps } from '@/hooks/use-notification-taps';
import { useQuickActions } from '@/hooks/use-quick-actions';
import { useTimer } from '@/lib/timer';

/**
 * System integrations that need the signed-in session and timer: app icon quick
 * actions and update notification taps.
 */
export function AppIntegrations() {
  const { timer } = useTimer();
  useQuickActions(timer);
  useNotificationTaps();
  return null;
}
