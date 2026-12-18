import type { LiveActivityFactory } from 'expo-widgets';

import type { TimerSurfaceProps } from './types';

/** Live Activities exist only on iOS (see timer-activity.ios.tsx). */
export const TimerActivity: LiveActivityFactory<TimerSurfaceProps> | null = null;
