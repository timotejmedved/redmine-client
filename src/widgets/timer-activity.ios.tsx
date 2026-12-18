import { HStack, Image, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import {
  font,
  foregroundStyle,
  frame,
  lineLimit,
  monospacedDigit,
  padding,
} from '@expo/ui/swift-ui/modifiers';
import { createLiveActivity, type LiveActivityEnvironment } from 'expo-widgets';

import type { TimerSurfaceProps } from './types';

/**
 * The running timer on the Lock Screen and in the Dynamic Island, counting up live
 * without the app running. Tapping it opens the issue.
 */
const TimerActivityLayout = (props: TimerSurfaceProps, environment: LiveActivityEnvironment) => {
  'widget';
  const started = new Date(props.startedAt);
  const accent = '#FF9F0A';
  const dimmed = environment.isLuminanceReduced;

  const timer = (size: number) => (
    <Text
      date={started}
      dateStyle="timer"
      modifiers={[font({ size, weight: 'semibold', design: 'rounded' }), monospacedDigit(), foregroundStyle(accent)]}
    />
  );

  return {
    banner: (
      <HStack spacing={12} modifiers={[padding({ all: 16 })]}>
        <Image
          systemName="timer"
          modifiers={[font({ size: 28, weight: 'semibold' }), foregroundStyle(dimmed ? 'white' : accent)]}
        />
        <VStack alignment="leading" spacing={2}>
          <Text modifiers={[font({ textStyle: 'subheadline', weight: 'semibold' }), foregroundStyle({ type: 'hierarchical', style: 'secondary' })]}>
            Issue #{props.issueId}
          </Text>
          <Text modifiers={[font({ textStyle: 'headline' }), lineLimit(2)]}>{props.subject}</Text>
        </VStack>
        <Spacer />
        {timer(28)}
      </HStack>
    ),
    compactLeading: <Image systemName="timer" modifiers={[foregroundStyle(accent)]} />,
    compactTrailing: (
      <Text
        date={started}
        dateStyle="timer"
        modifiers={[monospacedDigit(), foregroundStyle(accent), frame({ maxWidth: 64 })]}
      />
    ),
    minimal: <Image systemName="timer" modifiers={[foregroundStyle(accent)]} />,
    expandedLeading: (
      <HStack spacing={6} modifiers={[padding({ leading: 4 })]}>
        <Image systemName="timer" modifiers={[foregroundStyle(accent)]} />
        <Text modifiers={[font({ textStyle: 'headline' })]}>#{props.issueId}</Text>
      </HStack>
    ),
    expandedTrailing: timer(22),
    expandedBottom: (
      <Text modifiers={[font({ textStyle: 'subheadline' }), lineLimit(2), foregroundStyle({ type: 'hierarchical', style: 'secondary' })]}>
        {props.subject}
      </Text>
    ),
  };
};

export const TimerActivity = createLiveActivity('TimerActivity', TimerActivityLayout);
