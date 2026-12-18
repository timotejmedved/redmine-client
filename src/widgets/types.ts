/**
 * What the timer widget and Live Activity show. Widget layouts run in their own
 * runtime and receive these props as JSON, so dates travel as epoch milliseconds.
 */
export type TimerSurfaceProps = {
  /** 0 when no timer is running. */
  issueId: number;
  subject: string;
  /** Epoch milliseconds; 0 when no timer is running. */
  startedAt: number;
};

export const IDLE_TIMER: TimerSurfaceProps = { issueId: 0, subject: '', startedAt: 0 };
