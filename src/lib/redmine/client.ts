import { Directory, File, Paths, UploadType } from 'expo-file-system';

import type {
  Attachment,
  Issue,
  IssueChanges,
  IssueQuery,
  IssueRelation,
  IssueStatus,
  Membership,
  NamedRef,
  Paged,
  Project,
  RelationType,
  SavedQuery,
  SearchResult,
  TimeEntry,
  TimeEntryActivity,
  TimeEntryChanges,
  TimeEntryQuery,
  UploadToken,
  User,
  Version,
} from './types';

export type Credentials =
  | { kind: 'apiKey'; baseUrl: string; apiKey: string }
  | { kind: 'password'; baseUrl: string; username: string; password: string };

export class RedmineError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = 'RedmineError';
  }
}

/** Accepts "redmine.example.com", "https://x/redmine/" etc. and returns "https://x/redmine". */
export function normalizeBaseUrl(input: string): string {
  let url = input.trim();
  if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
  return url.replace(/\/+$/, '');
}

function toQuery(params: Record<string, string | number | undefined>): string {
  const parts = Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`);
  return parts.length ? `?${parts.join('&')}` : '';
}

function base64(input: string): string {
  // btoa is available in Hermes; encode UTF-8 first so non-ASCII passwords work.
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  bytes.forEach((b) => (binary += String.fromCharCode(b)));
  return btoa(binary);
}

function describeErrors(body: unknown): string | undefined {
  if (body && typeof body === 'object' && 'errors' in body) {
    const errors = (body as { errors: unknown }).errors;
    if (Array.isArray(errors)) return errors.join('\n');
  }
  return undefined;
}

export class RedmineClient {
  constructor(
    readonly baseUrl: string,
    private readonly authHeader: Record<string, string>,
  ) {}

  /** Auth headers for requests made outside `request()`, e.g. by expo-image. */
  get authHeaders(): Record<string, string> {
    return { ...this.authHeader };
  }

  static withApiKey(baseUrl: string, apiKey: string) {
    return new RedmineClient(normalizeBaseUrl(baseUrl), { 'X-Redmine-API-Key': apiKey.trim() });
  }

  static withPassword(baseUrl: string, username: string, password: string) {
    return new RedmineClient(normalizeBaseUrl(baseUrl), {
      Authorization: `Basic ${base64(`${username}:${password}`)}`,
    });
  }

  private async request<T>(method: string, path: string, body?: unknown): Promise<T> {
    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}${path}`, {
        method,
        headers: {
          Accept: 'application/json',
          ...(body !== undefined ? { 'Content-Type': 'application/json' } : null),
          ...this.authHeader,
        },
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
    } catch {
      throw new RedmineError(`Could not reach ${this.baseUrl}. Check the address and your connection.`);
    }

    if (response.status === 204) return undefined as T;

    const text = await response.text();
    let json: unknown;
    try {
      json = text ? JSON.parse(text) : undefined;
    } catch {
      json = undefined;
    }

    if (!response.ok) {
      const message =
        describeErrors(json) ??
        (response.status === 401
          ? 'Authentication failed. Check your credentials and that the REST API is enabled.'
          : response.status === 403
            ? 'You do not have permission to do that.'
            : response.status === 404
              ? 'Not found.'
              : `Request failed (${response.status}).`);
      throw new RedmineError(message, response.status);
    }
    if (json === undefined && text) {
      throw new RedmineError('The server did not return JSON. Is this a Redmine URL?');
    }
    return json as T;
  }

  // Account
  async currentUser(): Promise<User> {
    const { user } = await this.request<{ user: User }>('GET', '/users/current.json');
    return user;
  }

  // Projects
  async projects(offset = 0, limit = 100) {
    return this.request<Paged<'projects', Project>>(
      'GET',
      `/projects.json${toQuery({ offset, limit })}`,
    );
  }

  async allProjects(): Promise<Project[]> {
    const all: Project[] = [];
    for (let offset = 0; ; offset += 100) {
      const page = await this.projects(offset, 100);
      all.push(...page.projects);
      if (all.length >= page.total_count || page.projects.length === 0) return all;
    }
  }

  async project(id: number) {
    const { project } = await this.request<{ project: Project }>(
      'GET',
      `/projects/${id}.json?include=trackers`,
    );
    return project as Project & { trackers?: NamedRef[] };
  }

  async memberships(projectId: number): Promise<Membership[]> {
    const { memberships } = await this.request<Paged<'memberships', Membership>>(
      'GET',
      `/projects/${projectId}/memberships.json?limit=100`,
    );
    return memberships;
  }

  // Issues
  async issues(query: IssueQuery) {
    return this.request<Paged<'issues', Issue>>(
      'GET',
      `/issues.json${toQuery({ sort: 'updated_on:desc', limit: 25, ...query })}`,
    );
  }

  async issue(id: number): Promise<Issue> {
    const { issue } = await this.request<{ issue: Issue }>(
      'GET',
      `/issues/${id}.json?include=journals,attachments,allowed_statuses,children,relations,watchers`,
    );
    return issue;
  }

  /** An issue with its history only: lighter than issue() for background checks. */
  async issueWithJournals(id: number): Promise<Issue> {
    const { issue } = await this.request<{ issue: Issue }>(
      'GET',
      `/issues/${id}.json?include=journals`,
    );
    return issue;
  }

  async createIssue(changes: IssueChanges & { project_id: number; subject: string }) {
    const { issue } = await this.request<{ issue: Issue }>('POST', '/issues.json', {
      issue: changes,
    });
    return issue;
  }

  updateIssue(id: number, changes: IssueChanges) {
    return this.request<void>('PUT', `/issues/${id}.json`, { issue: changes });
  }

  /** Issues by id, any status, for showing related and parent issues (unknown ids are skipped). */
  async issuesByIds(ids: number[]): Promise<Issue[]> {
    if (!ids.length) return [];
    const { issues } = await this.issues({
      issue_id: [...new Set(ids)].join(','),
      status_id: '*',
      limit: 100,
    });
    return issues;
  }

  // Watchers
  addWatcher(issueId: number, userId: number) {
    return this.request<void>('POST', `/issues/${issueId}/watchers.json`, { user_id: userId });
  }

  removeWatcher(issueId: number, userId: number) {
    return this.request<void>('DELETE', `/issues/${issueId}/watchers/${userId}.json`);
  }

  // Relations
  async createRelation(
    issueId: number,
    relation: { issue_to_id: number; relation_type: RelationType; delay?: number },
  ) {
    const { relation: created } = await this.request<{ relation: IssueRelation }>(
      'POST',
      `/issues/${issueId}/relations.json`,
      { relation },
    );
    return created;
  }

  deleteRelation(relationId: number) {
    return this.request<void>('DELETE', `/relations/${relationId}.json`);
  }

  // Project settings used by the issue form
  /** Versions usable in a project, including ones shared from other projects. */
  async versions(projectId: number): Promise<Version[]> {
    const { versions } = await this.request<{ versions: Version[] }>(
      'GET',
      `/projects/${projectId}/versions.json`,
    );
    return versions;
  }

  async issueCategories(projectId: number): Promise<NamedRef[]> {
    const { issue_categories } = await this.request<{ issue_categories: NamedRef[] }>(
      'GET',
      `/projects/${projectId}/issue_categories.json?limit=100`,
    );
    return issue_categories;
  }

  // Saved queries
  async savedQueries(): Promise<SavedQuery[]> {
    const all: SavedQuery[] = [];
    for (let offset = 0; offset < 500; offset += 100) {
      const page = await this.request<Paged<'queries', SavedQuery>>(
        'GET',
        `/queries.json${toQuery({ offset, limit: 100 })}`,
      );
      all.push(...page.queries);
      if (all.length >= page.total_count || page.queries.length === 0) break;
    }
    return all;
  }

  // Enumerations
  async statuses(): Promise<IssueStatus[]> {
    const { issue_statuses } = await this.request<{ issue_statuses: IssueStatus[] }>(
      'GET',
      '/issue_statuses.json',
    );
    return issue_statuses;
  }

  async trackers(): Promise<NamedRef[]> {
    const { trackers } = await this.request<{ trackers: NamedRef[] }>('GET', '/trackers.json');
    return trackers;
  }

  async priorities(): Promise<(NamedRef & { is_default?: boolean })[]> {
    const { issue_priorities } = await this.request<{
      issue_priorities: (NamedRef & { is_default?: boolean })[];
    }>('GET', '/enumerations/issue_priorities.json');
    return issue_priorities;
  }

  async timeEntryActivities(): Promise<TimeEntryActivity[]> {
    const { time_entry_activities } = await this.request<{
      time_entry_activities: TimeEntryActivity[];
    }>('GET', '/enumerations/time_entry_activities.json');
    return time_entry_activities.filter((a) => a.active !== false);
  }

  /** Activities enabled for a project (Redmine 4.2+ lets projects override the global list). */
  async projectActivities(projectId: number): Promise<TimeEntryActivity[] | undefined> {
    const { project } = await this.request<{
      project: Project & { time_entry_activities?: TimeEntryActivity[] };
    }>('GET', `/projects/${projectId}.json?include=time_entry_activities`);
    return project.time_entry_activities;
  }

  // Time tracking
  async timeEntries(query: TimeEntryQuery) {
    return this.request<Paged<'time_entries', TimeEntry>>(
      'GET',
      `/time_entries.json${toQuery({ limit: 25, ...query })}`,
    );
  }

  /** Every entry matching the query, following pagination (capped to keep requests bounded). */
  async allTimeEntries(query: Omit<TimeEntryQuery, 'offset' | 'limit'>, max = 500) {
    const all: TimeEntry[] = [];
    for (let offset = 0; offset < max; offset += 100) {
      const page = await this.timeEntries({ ...query, offset, limit: 100 });
      all.push(...page.time_entries);
      if (all.length >= page.total_count || page.time_entries.length === 0) break;
    }
    return all;
  }

  async timeEntry(id: number): Promise<TimeEntry> {
    const { time_entry } = await this.request<{ time_entry: TimeEntry }>(
      'GET',
      `/time_entries/${id}.json`,
    );
    return time_entry;
  }

  async createTimeEntry(entry: TimeEntryChanges & { hours: number }) {
    const { time_entry } = await this.request<{ time_entry: TimeEntry }>(
      'POST',
      '/time_entries.json',
      { time_entry: entry },
    );
    return time_entry;
  }

  updateTimeEntry(id: number, changes: TimeEntryChanges) {
    return this.request<void>('PUT', `/time_entries/${id}.json`, { time_entry: changes });
  }

  deleteTimeEntry(id: number) {
    return this.request<void>('DELETE', `/time_entries/${id}.json`);
  }

  // Search
  async searchIssues(q: string, offset = 0) {
    return this.request<Paged<'results', SearchResult>>(
      'GET',
      `/search.json${toQuery({ q, issues: 1, offset, limit: 25 })}`,
    );
  }

  // Attachments
  /**
   * Sends a file to POST /uploads.json and returns a token to attach it with
   * (`uploads` in createIssue/updateIssue). Tokens expire if never attached.
   */
  async uploadFile(
    file: File,
    filename: string,
    contentType?: string,
    options?: { onProgress?: (fraction: number) => void; signal?: AbortSignal },
  ): Promise<UploadToken> {
    let result;
    try {
      result = await file.upload(`${this.baseUrl}/uploads.json${toQuery({ filename })}`, {
        httpMethod: 'POST',
        uploadType: UploadType.BINARY_CONTENT,
        headers: {
          Accept: 'application/json',
          // Redmine only accepts uploads sent as raw octet-stream bodies.
          'Content-Type': 'application/octet-stream',
          ...this.authHeader,
        },
        // Report while the app is open; a background session can be deferred by iOS.
        sessionType: 'foreground',
        signal: options?.signal,
        onProgress: options?.onProgress
          ? ({ bytesSent, totalBytes }) =>
              totalBytes > 0 && options.onProgress?.(Math.min(1, bytesSent / totalBytes))
          : undefined,
      });
    } catch (error) {
      if ((error as Error).name === 'AbortError') throw error;
      throw new RedmineError(`Could not upload ${filename}. Check your connection.`);
    }

    let json: unknown;
    try {
      json = result.body ? JSON.parse(result.body) : undefined;
    } catch {
      json = undefined;
    }
    if (result.status < 200 || result.status >= 300) {
      throw new RedmineError(
        describeErrors(json) ??
          (result.status === 413
            ? `${filename} is too large for the server.`
            : result.status === 403
              ? 'You do not have permission to add attachments.'
              : `Upload failed (${result.status}).`),
        result.status,
      );
    }
    const token = (json as { upload?: { token?: string } } | undefined)?.upload?.token;
    if (!token) throw new RedmineError('The server did not return an upload token.');
    return { token, filename, content_type: contentType || undefined };
  }

  async deleteAttachment(id: number) {
    await this.request<void>('DELETE', `/attachments/${id}.json`);
    try {
      const cached = new Directory(Paths.cache, 'attachments', String(id));
      if (cached.exists) cached.delete();
    } catch {
      // A stale cache entry is harmless.
    }
  }

  /**
   * Built from baseUrl rather than the API's content_url, which uses the server's
   * configured host name and can point somewhere this device can't reach.
   */
  attachmentUrl(attachment: Pick<Attachment, 'id' | 'filename'>) {
    return `${this.baseUrl}/attachments/download/${attachment.id}/${encodeURIComponent(attachment.filename)}`;
  }

  /** Server-rendered thumbnail (needs ImageMagick on the server; 404 otherwise). */
  attachmentThumbnailUrl(attachment: Pick<Attachment, 'id'>, size = 200) {
    return `${this.baseUrl}/attachments/thumbnail/${attachment.id}/${size}`;
  }

  /** Downloads an attachment into the cache (reusing an earlier download) and returns it. */
  async downloadAttachment(
    attachment: Attachment,
    options?: { onProgress?: (fraction: number) => void; signal?: AbortSignal },
  ): Promise<File> {
    const dir = new Directory(Paths.cache, 'attachments', String(attachment.id));
    dir.create({ intermediates: true, idempotent: true });
    // Attachments never change once uploaded, so a complete cached copy is current.
    const target = new File(dir, attachment.filename.replace(/[/\\]/g, '_'));
    if (target.exists && target.size === attachment.filesize) return target;
    try {
      return await File.downloadFileAsync(this.attachmentUrl(attachment), target, {
        headers: this.authHeader,
        idempotent: true,
        signal: options?.signal,
        onProgress: options?.onProgress
          ? ({ bytesWritten, totalBytes }) => {
              const total = totalBytes > 0 ? totalBytes : attachment.filesize;
              if (total > 0) options.onProgress?.(Math.min(1, bytesWritten / total));
            }
          : undefined,
      });
    } catch (error) {
      if ((error as Error).name === 'AbortError') throw error;
      const message = (error as Error).message ?? '';
      const status = /\b(401|403|404)\b/.exec(message)?.[1];
      throw new RedmineError(
        status === '404'
          ? 'This attachment no longer exists.'
          : status
            ? 'You do not have permission to download this attachment.'
            : `Could not download ${attachment.filename}. Check your connection.`,
        status ? Number(status) : undefined,
      );
    }
  }

  issueUrl(id: number) {
    return `${this.baseUrl}/issues/${id}`;
  }
}
