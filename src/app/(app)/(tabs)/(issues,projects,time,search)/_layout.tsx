import { Stack } from 'expo-router';

/**
 * One stack definition shared by the Issues, Projects, Time and Search tabs. Each tab
 * gets its own navigation history, and issue/project screens can be pushed
 * inside whichever tab the user is in.
 */
export const unstable_settings = {
  anchor: 'index',
  projects: { anchor: 'projects' },
  time: { anchor: 'time' },
  search: { anchor: 'search' },
};

export default function TabStackLayout() {
  return <Stack screenOptions={{ headerBackButtonDisplayMode: 'minimal' }} />;
}
