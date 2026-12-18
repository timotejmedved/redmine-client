/** Minimal Redmine REST API types (https://www.redmine.org/projects/redmine/wiki/Rest_api). */

export type NamedRef = { id: number; name: string };

export type User = {
  id: number;
  login: string;
  firstname: string;
  lastname: string;
  mail?: string;
  api_key?: string;
};

export type Project = {
  id: number;
  name: string;
  identifier: string;
  description?: string;
  parent?: NamedRef;
  status: number;
  is_public?: boolean;
  created_on: string;
  updated_on: string;
};

export type IssueStatus = NamedRef & { is_closed: boolean };

export type JournalDetail = {
  property: 'attr' | 'cf' | 'attachment' | 'relation' | string;
  name: string;
  old_value?: string | null;
  new_value?: string | null;
};

export type Journal = {
  id: number;
  user: NamedRef;
  notes: string | null;
  created_on: string;
  private_notes?: boolean;
  details: JournalDetail[];
};

export type Attachment = {
  id: number;
  filename: string;
  filesize: number;
  content_type?: string;
  content_url: string;
  /** Present for images when the server can render thumbnails (Redmine 4.1+). */
  thumbnail_url?: string;
  description?: string;
  author: NamedRef;
  created_on: string;
};

/** A file sent to POST /uploads.json, ready to attach to an issue with its token. */
export type UploadToken = {
  token: string;
  filename: string;
  content_type?: string;
};

export type Issue = {
  id: number;
  project: NamedRef;
  tracker: NamedRef;
  status: NamedRef & { is_closed?: boolean };
  priority: NamedRef;
  author: NamedRef;
  assigned_to?: NamedRef;
  category?: NamedRef;
  fixed_version?: NamedRef;
  parent?: { id: number };
  is_private?: boolean;
  subject: string;
  description?: string | null;
  start_date?: string | null;
  due_date?: string | null;
  done_ratio: number;
  estimated_hours?: number | null;
  spent_hours?: number;
  created_on: string;
  updated_on: string;
  closed_on?: string | null;
  journals?: Journal[];
  attachments?: Attachment[];
  allowed_statuses?: IssueStatus[];
  /** Direct subtasks (include=children). */
  children?: IssueChild[];
  /** include=relations. */
  relations?: IssueRelation[];
  /** include=watchers; only returned to users allowed to see watchers. */
  watchers?: NamedRef[];
};

export type IssueChild = {
  id: number;
  tracker: NamedRef;
  subject: string;
  children?: IssueChild[];
};

export type RelationType =
  | 'relates'
  | 'duplicates'
  | 'duplicated'
  | 'blocks'
  | 'blocked'
  | 'precedes'
  | 'follows'
  | 'copied_to'
  | 'copied_from';

export type IssueRelation = {
  id: number;
  issue_id: number;
  issue_to_id: number;
  relation_type: RelationType;
  delay?: number | null;
};

export type Version = NamedRef & {
  project: NamedRef;
  status: 'open' | 'locked' | 'closed';
  due_date?: string | null;
  sharing?: string;
};

/** A saved issue query (GET /queries.json). */
export type SavedQuery = {
  id: number;
  name: string;
  is_public: boolean;
  /** Set for queries that belong to one project. */
  project_id?: number | null;
};

export type Membership = {
  id: number;
  project: NamedRef;
  user?: NamedRef;
  group?: NamedRef;
  roles: NamedRef[];
};

export type Paged<K extends string, T> = { [key in K]: T[] } & {
  total_count: number;
  offset: number;
  limit: number;
};

export type SearchResult = {
  id: number;
  title: string;
  type: string;
  url: string;
  description: string;
  datetime: string;
};

export type IssueStatusFilter = 'open' | 'closed' | '*';

export type IssueQuery = {
  /** Comma-separated issue ids. */
  issue_id?: string;
  project_id?: number;
  assigned_to_id?: 'me' | number;
  author_id?: 'me' | number;
  watcher_id?: 'me' | number;
  /** A saved query's id: the server applies its filters. */
  query_id?: number;
  status_id?: IssueStatusFilter;
  /** A Redmine date filter, e.g. ">=2024-01-02T08:12:32Z". */
  updated_on?: string;
  sort?: string;
  offset?: number;
  limit?: number;
};

export type IssueChanges = Partial<{
  project_id: number;
  tracker_id: number;
  status_id: number;
  priority_id: number;
  assigned_to_id: number | '';
  subject: string;
  description: string;
  done_ratio: number;
  /** "YYYY-MM-DD", or '' to clear. */
  start_date: string;
  due_date: string;
  estimated_hours: number | '';
  fixed_version_id: number | '';
  category_id: number | '';
  parent_issue_id: number | '';
  notes: string;
  /** Makes `notes` visible only to users allowed to see private notes. */
  private_notes: boolean;
  /** Files uploaded beforehand with RedmineClient.uploadFile, attached on save. */
  uploads: UploadToken[];
}>;

export type TimeEntryActivity = NamedRef & { is_default?: boolean; active?: boolean };

export type TimeEntry = {
  id: number;
  project: NamedRef;
  issue?: { id: number };
  user: NamedRef;
  activity: NamedRef;
  hours: number;
  comments: string;
  /** Local date, "YYYY-MM-DD". */
  spent_on: string;
  created_on: string;
  updated_on: string;
};

export type TimeEntryQuery = {
  user_id?: 'me' | number;
  issue_id?: number;
  project_id?: number;
  /** "YYYY-MM-DD", inclusive. */
  from?: string;
  to?: string;
  offset?: number;
  limit?: number;
};

export type TimeEntryChanges = Partial<{
  issue_id: number;
  project_id: number;
  spent_on: string;
  hours: number;
  activity_id: number;
  comments: string;
}>;
