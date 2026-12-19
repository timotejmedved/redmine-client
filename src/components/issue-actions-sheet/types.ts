import type { Issue } from '@/lib/redmine/types';

export type IssueActionsSheetProps = {
  /** The issue whose actions to show; null keeps the sheet closed. */
  issue: Issue | null;
  onDismiss: () => void;
};
