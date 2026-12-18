import type {
  Issue,
  IssueChanges,
  IssueQuery,
  IssueStatus,
  Membership,
  NamedRef,
  Paged,
  Project,
  SearchResult,
  User,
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
      `/issues/${id}.json?include=journals,attachments,allowed_statuses`,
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

  // Search
  async searchIssues(q: string, offset = 0) {
    return this.request<Paged<'results', SearchResult>>(
      'GET',
      `/search.json${toQuery({ q, issues: 1, offset, limit: 25 })}`,
    );
  }

  issueUrl(id: number) {
    return `${this.baseUrl}/issues/${id}`;
  }
}
