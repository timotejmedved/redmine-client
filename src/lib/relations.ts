import type { IssueRelation, RelationType } from './redmine/types';

/** What a relation means from each side: [seen from issue_id, seen from issue_to_id]. */
const LABELS: Record<RelationType, [string, string]> = {
  relates: ['Related to', 'Related to'],
  duplicates: ['Duplicates', 'Duplicated by'],
  duplicated: ['Duplicated by', 'Duplicates'],
  blocks: ['Blocks', 'Blocked by'],
  blocked: ['Blocked by', 'Blocks'],
  precedes: ['Precedes', 'Follows'],
  follows: ['Follows', 'Precedes'],
  copied_to: ['Copied to', 'Copied from'],
  copied_from: ['Copied from', 'Copied to'],
};

/** Relation types offered when adding one, phrased from the current issue's side. */
export const RELATION_CHOICES: { value: RelationType; label: string }[] = [
  { value: 'relates', label: 'Related to' },
  { value: 'blocks', label: 'Blocks' },
  { value: 'blocked', label: 'Blocked by' },
  { value: 'precedes', label: 'Precedes' },
  { value: 'follows', label: 'Follows' },
  { value: 'duplicates', label: 'Duplicates' },
  { value: 'duplicated', label: 'Duplicated by' },
  { value: 'copied_to', label: 'Copied to' },
  { value: 'copied_from', label: 'Copied from' },
];

/** The other issue in a relation and how it relates, seen from `issueId`. */
export function describeRelation(relation: IssueRelation, issueId: number) {
  const forward = relation.issue_id === issueId;
  const [label, inverse] = LABELS[relation.relation_type] ?? [relation.relation_type, relation.relation_type];
  const delay =
    relation.delay && (relation.relation_type === 'precedes' || relation.relation_type === 'follows')
      ? ` (${relation.delay} day${Math.abs(relation.delay) === 1 ? '' : 's'})`
      : '';
  return {
    otherId: forward ? relation.issue_to_id : relation.issue_id,
    label: `${forward ? label : inverse}${delay}`,
  };
}
