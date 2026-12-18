import { useQuickActions } from '@/hooks/use-quick-actions';
import { useTimer } from '@/lib/timer';

/** System integrations that need the signed-in session and timer: app icon quick actions. */
export function AppIntegrations() {
  const { timer } = useTimer();
  useQuickActions(timer);
  return null;
}
