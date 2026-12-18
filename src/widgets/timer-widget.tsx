import type { Widget } from 'expo-widgets';

import type { TimerSurfaceProps } from './types';

/** No widgets on web (see timer-widget.ios.tsx and timer-widget.android.tsx). */
export const TimerWidget: Widget<TimerSurfaceProps> | null = null;
