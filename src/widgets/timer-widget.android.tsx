import { Column, Row, Spacer, Text } from '@expo/ui/jetpack-compose';
import { fillMaxSize, openURL, paddingAll, background, cornerRadius } from '@expo/ui/jetpack-compose/modifiers';
import { createWidget } from 'expo-widgets';

import { IDLE_TIMER, type TimerSurfaceProps } from './types';

/**
 * Home screen widget: the running timer's issue and start time, or a shortcut to
 * log time. Android widgets can't count live, so it shows when the timer started.
 * Runs in the widget's isolated runtime, so everything it needs is declared inside.
 */
const TimerWidgetLayout = (props: TimerSurfaceProps) => {
  'widget';
  const running = props.issueId > 0;
  const url = running ? `redmineclient://issues/${props.issueId}` : 'redmineclient://log-time';
  const started = new Date(props.startedAt);
  const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);
  const time = `${started.getHours()}:${pad(started.getMinutes())}`;

  return (
    <Column
      verticalArrangement="center"
      modifiers={[fillMaxSize(), background('#1F5FF9'), cornerRadius(24), paddingAll(16), openURL(url)]}>
      <Text color="#FFFFFF" maxLines={1} style={{ fontSize: 14, fontWeight: '600' }}>
        {running ? `Timer · #${props.issueId}` : 'Redmine timer'}
      </Text>
      <Spacer />
      <Text color="#FFFFFF" maxLines={2} style={{ fontSize: 16, fontWeight: '700' }}>
        {running ? props.subject : 'No timer running'}
      </Text>
      <Row>
        <Text color="#D6E2FF" maxLines={1} style={{ fontSize: 13 }}>
          {running ? `Started at ${time} · tap to open` : 'Tap to log time'}
        </Text>
      </Row>
    </Column>
  );
};

export const TimerWidget = createWidget('TimerWidget', TimerWidgetLayout, IDLE_TIMER);
