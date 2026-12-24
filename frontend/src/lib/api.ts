import type {
  AnomalyReportDTO,
  ApiErrorResponse,
  ApiSuccessResponse,
  ApprovalDTO,
  AuditLogDTO,
  AuthSessionResponseDTO,
  AuthTokensDTO,
  AuthUserDTO,
  ClassifyProblemDTO,
  CompanyDTO,
  DashboardOverviewDTO,
  Department,
  DocumentMetaDTO,
  SolveQueryResponseDTO,
  TaskDTO,
  TaskPriority,
  UserRole,
  WorkflowDTO,
  WorkspaceThreadEntryDTO,
} from '@resolveai/shared-types';

import {
  clearOfflineDemoSandbox,
  isOfflineDemoSandbox,
  offlineDemoApi,
  startOfflineDemoSandbox,
} from './demoSandbox';

const API_BASE = import.meta.env.VITE_API_URL ?? '/api/v1';

const TOKEN_STORAGE_KEY = 'resolveai_tokens';

function isGuestPreviewActive(): boolean {
  return isOfflineDemoSandbox() || !getStoredTokens()?.accessToken;
}

export function getStoredTokens(): AuthTokensDTO | null {
  const raw = localStorage.getItem(TOKEN_STORAGE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AuthTokensDTO;
  } catch {
    return null;
  }
}

export function setStoredTokens(tokens: AuthTokensDTO | null): void {
  if (!tokens) {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    return;
  }
  localStorage.setItem(TOKEN_STORAGE_KEY, JSON.stringify(tokens));
}

export class ApiClientError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

let refreshInFlight: Promise<AuthTokensDTO | null> | null = null;

async function refreshSessionTokens(): Promise<AuthTokensDTO | null> {
  if (refreshInFlight) return refreshInFlight;

  const current = getStoredTokens();
  if (!current?.refreshToken) return null;

  refreshInFlight = (async () => {
    try {
      const res = await fetch(`${API_BASE}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: current.refreshToken }),
      });
      if (!res.ok) {
        setStoredTokens(null);
        return null;
      }
      const payload = (await res.json()) as ApiSuccessResponse<{ tokens: AuthTokensDTO }>;
      setStoredTokens(payload.data.tokens);
      return payload.data.tokens;
    } catch {
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

async function request<T>(path: string, init: RequestInit = {}, retry = true): Promise<T> {
  const tokens = getStoredTokens();
  const headers = new Headers(init.headers);
  if (!headers.has('Content-Type') && init.body && !(init.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }
  if (tokens?.accessToken) {
    headers.set('Authorization', `Bearer ${tokens.accessToken}`);
  }

  const res = await fetch(`${API_BASE}${path}`, { ...init, headers });

  if (res.status === 401 && retry && tokens?.refreshToken) {
    const refreshed = await refreshSessionTokens();
    if (refreshed) {
      return request<T>(path, init, false);
    }
  }

  const contentType = res.headers.get('content-type') ?? '';
  if (!contentType.includes('application/json')) {
    throw new ApiClientError(res.status, 'NON_JSON_RESPONSE', 'Backend API is unavailable');
  }

  const json = (await res.json()) as ApiSuccessResponse<T> | ApiErrorResponse;
  if (!res.ok || !json.success) {
    const errBody = !json.success ? json.error : { code: 'REQUEST_FAILED', message: 'Request failed' };
    throw new ApiClientError(res.status, errBody.code, errBody.message);
  }

  return json.data;
}

export const api = {
  registerWorkspace: (body: {
    companyName: string;
    industry?: string;
    adminName: string;
    email: string;
    password: string;
  }) => request<AuthSessionResponseDTO>('/auth/register', { method: 'POST', body: JSON.stringify(body) }),

  login: (body: { email: string; password: string }) =>
    request<AuthSessionResponseDTO>('/auth/login', { method: 'POST', body: JSON.stringify(body) }),

  startDemoSession: async (): Promise<AuthSessionResponseDTO> => {
    try {
      clearOfflineDemoSandbox();
      return await request<AuthSessionResponseDTO>('/auth/demo', { method: 'POST' });
    } catch (err) {
      if (
        err instanceof TypeError ||
        (err instanceof ApiClientError &&
          (err.code === 'NON_JSON_RESPONSE' || err.status === 404 || err.status >= 502))
      ) {
        return startOfflineDemoSandbox();
      }
      throw err;
    }
  },

  logout: (refreshToken: string) => {
    if (isOfflineDemoSandbox()) {
      clearOfflineDemoSandbox();
      return Promise.resolve({ loggedOut: true });
    }
    return request<{ loggedOut: boolean }>('/auth/logout', {
      method: 'POST',
      body: JSON.stringify({ refreshToken }),
    });
  },

  getMe: () =>
    isOfflineDemoSandbox()
      ? Promise.resolve(offlineDemoApi.getMe())
      : request<{ user: AuthUserDTO; company: CompanyDTO }>('/auth/me'),

  getOverview: () =>
    isGuestPreviewActive()
      ? Promise.resolve(offlineDemoApi.getOverview())
      : request<DashboardOverviewDTO>('/overview'),

  getAgentStatus: () =>
    isGuestPreviewActive()
      ? Promise.resolve(offlineDemoApi.getAgentStatus())
      : request<{
          enabledAgents: string[];
          accuracyThreshold: number;
          aiEngine: { reachable: boolean; details: Record<string, unknown> | null };
          registry: Record<string, unknown> | null;
        }>('/agents/status'),

  listTasks: () =>
    isGuestPreviewActive() ? Promise.resolve(offlineDemoApi.listTasks()) : request<TaskDTO[]>('/tasks'),

  createTask: (body: {
    title: string;
    description: string;
    department: Department;
    priority: TaskPriority;
    assignedAgent?: string;
    requiresApproval: boolean;
    actionType?: ApprovalDTO['actionType'];
  }) =>
    isOfflineDemoSandbox()
      ? Promise.resolve(offlineDemoApi.createTask(body))
      : request<{ task: TaskDTO; approval: ApprovalDTO | null }>('/tasks', {
          method: 'POST',
          body: JSON.stringify(body),
        }),

  updateTask: (id: string, body: { status?: TaskDTO['status']; priority?: TaskPriority }) =>
    isOfflineDemoSandbox()
      ? Promise.resolve(offlineDemoApi.updateTask(id, body))
      : request<TaskDTO>(`/tasks/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),

  listApprovals: () =>
    isGuestPreviewActive()
      ? Promise.resolve(offlineDemoApi.listApprovals())
      : request<ApprovalDTO[]>('/approvals'),

  reviewApproval: (id: string, body: { decision: 'approved' | 'rejected'; reviewNote?: string }) =>
    request<ApprovalDTO>(`/approvals/${id}/review`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  listDocuments: () =>
    isGuestPreviewActive()
      ? Promise.resolve(offlineDemoApi.listDocuments())
      : request<DocumentMetaDTO[]>('/documents'),

  listUsers: () => request<AuthUserDTO[]>('/users'),

  createUser: (body: {
    name: string;
    email: string;
    password: string;
    role: Exclude<UserRole, 'super_admin'>;
    department: Department;
  }) =>
    request<AuthUserDTO>('/users', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  updateUser: (
    id: string,
    body: {
      role?: Exclude<UserRole, 'super_admin'>;
      department?: Department;
      isActive?: boolean;
    },
  ) => request<AuthUserDTO>(`/users/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),

  updateCompany: (body: {
    name?: string;
    accuracyThreshold?: number;
    industry?: string;
    enabledAgents?: string[];
  }) => request<CompanyDTO>('/company', { method: 'PATCH', body: JSON.stringify(body) }),

  listAuditLogs: () => request<AuditLogDTO[]>('/audit-logs'),

  solveWorkspaceQuery: (body: {
    query: string;
    department?: Department;
    createActionIfProposed?: boolean;
  }) =>
    isOfflineDemoSandbox()
      ? Promise.resolve(offlineDemoApi.solveWorkspaceQuery(body))
      : request<SolveQueryResponseDTO>('/workspace/solve', {
          method: 'POST',
          body: JSON.stringify(body),
        }),

  uploadKnowledgeDocument: (file: File, department: Department) => {
    const form = new FormData();
    form.append('department', department);
    form.append('file', file);
    return request<DocumentMetaDTO>('/documents/upload', {
      method: 'POST',
      body: form,
    });
  },

  classifyProblem: (text: string) =>
    isOfflineDemoSandbox()
      ? Promise.resolve(offlineDemoApi.classifyProblem(text))
      : request<ClassifyProblemDTO>('/analytics/classify', {
          method: 'POST',
          body: JSON.stringify({ text }),
        }),

  getAnomalies: (metricName?: string, datasetName?: string) =>
    isGuestPreviewActive()
      ? Promise.resolve(offlineDemoApi.getAnomalies(metricName))
      : request<AnomalyReportDTO>('/analytics/anomalies', {
          method: 'POST',
          body: JSON.stringify({ metricName, datasetName }),
        }),

  listWorkflows: () =>
    isGuestPreviewActive()
      ? Promise.resolve(offlineDemoApi.listWorkflows())
      : request<WorkflowDTO[]>('/workflows'),

  createWorkflow: (body: {
    name: string;
    triggerType: WorkflowDTO['triggerType'];
    department: Department;
    promptTemplate: string;
    requiresApproval: boolean;
    webhookUrl?: string;
  }) =>
    request<WorkflowDTO>('/workflows', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  listWorkspaceThreads: () =>
    isGuestPreviewActive()
      ? Promise.resolve(offlineDemoApi.listWorkspaceThreads())
      : request<WorkspaceThreadEntryDTO[]>('/workspace/threads'),

  seedSampleDocuments: () =>
    request<DocumentMetaDTO[]>('/documents/seed-sample', { method: 'POST' }),

  deleteDocument: (id: string) =>
    request<{ deleted: boolean }>(`/documents/${id}`, { method: 'DELETE' }),

  toggleWorkflow: (id: string, isActive: boolean) =>
    request<WorkflowDTO>(`/workflows/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive }),
    }),

  deleteWorkflow: (id: string) =>
    request<{ deleted: boolean }>(`/workflows/${id}`, { method: 'DELETE' }),

  runWorkflow: (id: string) =>
    request<{
      workflow: WorkflowDTO;
      solveResult: SolveQueryResponseDTO;
      approval: ApprovalDTO | null;
    }>(`/workflows/${id}/run`, {
      method: 'POST',
    }),
};
