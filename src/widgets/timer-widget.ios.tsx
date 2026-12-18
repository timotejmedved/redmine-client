import { HStack, Image, Link, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import {
  containerBackground,
  font,
  foregroundStyle,
  lineLimit,
  monospacedDigit,
  widgetURL,
} from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

import { IDLE_TIMER, type TimerSurfaceProps } from './types';

/**
 * Home and Lock Screen widget: the running timer counting up, or shortcuts to log
 * time and create an issue. Runs in the widget extension's isolated runtime, so
 * everything it needs is declared inside the function.
 */
const TimerWidgetLayout = (props: TimerSurfaceProps, environment: WidgetEnvironment) => {
  'widget';
  const running = props.issueId > 0;
  const family = environment.widgetFamily;
  const url = running ? `redmineclient://issues/${props.issueId}` : 'redmineclient://log-time';
  const brand = {
    type: 'linearGradient' as const,
    colors: ['#2468FC', '#1153F6'],
    startPoint: { x: 0, y: 0 },
    endPoint: { x: 0, y: 1 },
  };

  if (family === 'accessoryInline') {
    return running ? (
      <Text
        date={new Date(props.startedAt)}
        dateStyle="timer"
        modifiers={[widgetURL(url), containerBackground('#00000000', 'widget')]}
      />
    ) : (
      <Text modifiers={[widgetURL(url), containerBackground('#00000000', 'widget')]}>No timer</Text>
    );
  }

  if (family === 'accessoryRectangular') {
    return (
      <VStack
        alignment="leading"
        spacing={1}
        modifiers={[widgetURL(url), containerBackground('#00000000', 'widget')]}>
        <HStack spacing={4}>
          <Image systemName="timer" />
          <Text modifiers={[font({ textStyle: 'headline' })]}>
            {running ? `#${props.issueId}` : 'Redmine'}
          </Text>
        </HStack>
        {running ? (
          <Text
            date={new Date(props.startedAt)}
            dateStyle="timer"
            modifiers={[font({ textStyle: 'title3', weight: 'semibold' }), monospacedDigit()]}
          />
        ) : (
          <Text modifiers={[font({ textStyle: 'caption' })]}>No timer running</Text>
        )}
        {running ? (
          <Text modifiers={[font({ textStyle: 'caption' }), lineLimit(1)]}>{props.subject}</Text>
        ) : null}
      </VStack>
    );
  }

  const background = containerBackground(brand, 'widget');
  const secondary = foregroundStyle('#FFFFFFBF');

  if (!running) {
    return (
      <VStack alignment="leading" spacing={6} modifiers={[background]}>
        <HStack>
          <Image systemName="timer" modifiers={[foregroundStyle('white')]} />
          <Spacer />
        </HStack>
        <Spacer />
        <Text modifiers={[font({ textStyle: 'headline' }), foregroundStyle('white')]}>
          No timer running
        </Text>
        {family === 'systemSmall' ? (
          <Link destination="redmineclient://log-time">
            <Text modifiers={[font({ textStyle: 'caption' }), secondary]}>Tap to log time</Text>
          </Link>
        ) : (
          <HStack spacing={16}>
            <Link destination="redmineclient://log-time">
              <HStack spacing={4}>
                <Image systemName="clock.badge.checkmark" modifiers={[foregroundStyle('white')]} />
                <Text modifiers={[font({ textStyle: 'subheadline', weight: 'semibold' }), foregroundStyle('white')]}>
                  Log Time
                </Text>
              </HStack>
            </Link>
            <Link destination="redmineclient://new-issue">
              <HStack spacing={4}>
                <Image systemName="square.and.pencil" modifiers={[foregroundStyle('white')]} />
                <Text modifiers={[font({ textStyle: 'subheadline', weight: 'semibold' }), foregroundStyle('white')]}>
                  New Issue
                </Text>
              </HStack>
            </Link>
          </HStack>
        )}
      </VStack>
    );
  }

  return (
    <VStack alignment="leading" spacing={4} modifiers={[background, widgetURL(url)]}>
      <HStack spacing={4}>
        <Image systemName="timer" modifiers={[foregroundStyle('white')]} />
        <Text modifiers={[font({ textStyle: 'subheadline', weight: 'semibold' }), foregroundStyle('white')]}>
          #{props.issueId}
        </Text>
        <Spacer />
      </HStack>
      <Text
        modifiers={[
          font({ textStyle: 'caption' }),
          secondary,
          lineLimit(family === 'systemSmall' ? 2 : 1),
        ]}>
        {props.subject}
      </Text>
      <Spacer />
      <Text
        date={new Date(props.startedAt)}
        dateStyle="timer"
        modifiers={[
          font({ size: family === 'systemSmall' ? 30 : 36, weight: 'bold', design: 'rounded' }),
          monospacedDigit(),
          foregroundStyle('white'),
        ]}
      />
    </VStack>
  );
};

export const TimerWidget = createWidget('TimerWidget', TimerWidgetLayout, IDLE_TIMER);
