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
  author: NamedRef;
  created_on: string;
};

export type Issue = {
  id: number;
  project: NamedRef;
  tracker: NamedRef;
  status: NamedRef & { is_closed?: boolean };
  priority: NamedRef;
  author: NamedRef;
  assigned_to?: NamedRef;
  parent?: { id: number };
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
  project_id?: number;
  assigned_to_id?: 'me' | number;
  status_id?: IssueStatusFilter;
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
  notes: string;
}>;
