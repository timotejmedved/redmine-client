import type { ReactNode } from 'react';

export type FormGroupProps = {
  children: ReactNode;
  /**
   * For tab screens, whose bottom edge already sits on the tab bar: leaves out
   * the room for the keyboard and the navigation bar.
   */
  aboveTabBar?: boolean;
};
