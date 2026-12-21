import type {
  AnomalyReportDTO,
  ApprovalDTO,
  AuthSessionResponseDTO,
  AuthUserDTO,
  ClassifyProblemDTO,
  CompanyDTO,
  DashboardOverviewDTO,
  Department,
  DocumentMetaDTO,
  SolveQueryResponseDTO,
  TaskDTO,
  TaskPriority,
  WorkflowDTO,
  WorkspaceThreadEntryDTO,
} from '@resolveai/shared-types';

const SANDBOX_FLAG_KEY = 'resolveai_demo_sandbox';
const SANDBOX_STATE_KEY = 'resolveai_demo_sandbox_state';

interface SandboxState {
  user: AuthUserDTO;
  company: CompanyDTO;
  tasks: TaskDTO[];
  approvals: ApprovalDTO[];
  workflows: WorkflowDTO[];
  documents: DocumentMetaDTO[];
  threads: WorkspaceThreadEntryDTO[];
}

export function isOfflineDemoSandbox(): boolean {
  return sessionStorage.getItem(SANDBOX_FLAG_KEY) === 'true';
}

export function clearOfflineDemoSandbox(): void {
  sessionStorage.removeItem(SANDBOX_FLAG_KEY);
  sessionStorage.removeItem(SANDBOX_STATE_KEY);
}

function createInitialSandboxState(): SandboxState {
  const now = new Date().toISOString();
  const companyId = 'demo-sandbox-corp';
  const userId = 'demo-visitor-01';

  const company: CompanyDTO = {
    id: companyId,
    name: 'ResolveAI Demo Corp',
    slug: 'demo-sandbox',
    industry: 'Enterprise SaaS',
    plan: 'enterprise',
    enabledAgents: [
      'master_agent',
      'it_agent',
      'hr_agent',
      'data_agent',
      'finance_agent',
      'sales_agent',
      'support_agent',
      'operations_agent',
      'verifier_agent',
    ],
    accuracyThreshold: 90,
    isDemo: true,
    createdAt: now,
  };

  const user: AuthUserDTO = {
    id: userId,
    companyId,
    name: 'Demo Visitor',
    email: 'visitor@demo.resolveai.local',
    role: 'demo_visitor',
    department: 'general',
    isActive: true,
    isDemo: true,
    createdAt: now,
  };

  const tasks: TaskDTO[] = [
    {
      id: 'demo-t1',
      companyId,
      title: 'Mitigate EU-West WireGuard VPN handshake timeouts',
      description: 'Lower WireGuard MTU to 1380 on eng-vpn-relay-02 and verify gateway pool maxPoolSize=40.',
      department: 'it',
      priority: 'high',
      status: 'pending_approval',
      assignedAgent: 'it_agent',
      createdByUserId: userId,
      requiresApproval: true,
      groundednessScore: 97.4,
      citations: [],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'demo-t2',
      companyId,
      title: 'Reallocate Q4 cloud GPU inference budget variance',
      description: 'Reallocate $14,200 from idle staging capacity to keep Q4 variance under 1.8%.',
      department: 'finance',
      priority: 'medium',
      status: 'pending_approval',
      assignedAgent: 'finance_agent',
      createdByUserId: userId,
      requiresApproval: true,
      groundednessScore: 95.6,
      citations: [],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'demo-t3',
      companyId,
      title: 'Diagnose June Q3 conversion dip in sales dataset',
      description: 'Isolation Forest flagged June ($118,400, z-score -2.41); XGBoost forecasts recovery above $168k.',
      department: 'data',
      priority: 'high',
      status: 'completed',
      assignedAgent: 'data_agent',
      createdByUserId: userId,
      requiresApproval: false,
      groundednessScore: 98.1,
      citations: [],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'demo-t4',
      companyId,
      title: 'Verify Q1 annual leave carryover policy for engineering',
      description: 'Full-time employees receive 24 annual paid leave days and may carry over up to 8 days into Q1.',
      department: 'hr',
      priority: 'low',
      status: 'approved',
      assignedAgent: 'hr_agent',
      createdByUserId: userId,
      requiresApproval: false,
      groundednessScore: 99.0,
      citations: [],
      createdAt: now,
      updatedAt: now,
    },
  ];

  const approvals: ApprovalDTO[] = [
    {
      id: 'demo-a1',
      companyId,
      taskId: 'demo-t1',
      actionType: 'create_ticket',
      title: 'Apply WireGuard MTU 1380 policy & open Jira INFRA-412',
      payloadPreview: { targetCluster: 'eng-vpn-relay-02', proposedMtu: 1380, jiraProject: 'INFRA' },
      requestedByAgent: 'it_agent',
      requestedByUserId: userId,
      status: 'pending',
      groundednessScore: 97.4,
      createdAt: now,
    },
    {
      id: 'demo-a2',
      companyId,
      taskId: 'demo-t2',
      actionType: 'trigger_workflow',
      title: 'Approve Q4 GPU capacity reallocation ($14,200)',
      payloadPreview: { sourcePool: 'staging-batch-gpu', targetPool: 'prod-inference', amountUsd: 14200 },
      requestedByAgent: 'finance_agent',
      requestedByUserId: userId,
      status: 'pending',
      groundednessScore: 95.6,
      createdAt: now,
    },
  ];

  const workflows: WorkflowDTO[] = [
    {
      id: 'demo-w1',
      companyId,
      name: 'VPN Latency & MTU Audit',
      triggerType: 'schedule',
      department: 'it',
      promptTemplate: 'Diagnose WireGuard VPN TLS handshake timeouts and verify MTU remediation policy.',
      requiresApproval: true,
      isActive: true,
      runCount: 7,
      lastRunAt: now,
      lastGroundednessScore: 97.4,
      createdByUserId: userId,
      createdAt: now,
    },
    {
      id: 'demo-w2',
      companyId,
      name: 'Weekly Revenue Anomaly Digest',
      triggerType: 'anomaly_alert',
      department: 'data',
      promptTemplate: 'Analyze Q3 revenue trends from uploaded CSV datasets and report anomalies.',
      requiresApproval: true,
      isActive: true,
      runCount: 4,
      lastRunAt: now,
      lastGroundednessScore: 98.1,
      createdByUserId: userId,
      createdAt: now,
    },
  ];

  const documents: DocumentMetaDTO[] = [
    {
      id: 'demo-d1',
      companyId,
      filename: 'network-runbook-2026.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 248320,
      department: 'it',
      status: 'indexed',
      chunkCount: 18,
      uploadedByUserId: userId,
      createdAt: now,
    },
    {
      id: 'demo-d2',
      companyId,
      filename: 'hr-leave-policy-2027.txt',
      mimeType: 'text/plain',
      sizeBytes: 18432,
      department: 'hr',
      status: 'indexed',
      chunkCount: 6,
      uploadedByUserId: userId,
      createdAt: now,
    },
    {
      id: 'demo-d3',
      companyId,
      filename: 'q3-sales-revenue.csv',
      mimeType: 'text/csv',
      sizeBytes: 42100,
      department: 'data',
      status: 'indexed',
      chunkCount: 12,
      uploadedByUserId: userId,
      createdAt: now,
    },
  ];

  const threads: WorkspaceThreadEntryDTO[] = [
    {
      id: 'demo-th1',
      companyId,
      userId,
      query: 'How do we fix WireGuard TLS handshake timeouts and MTU latency spikes?',
      department: 'it',
      result: {
        answer:
          'EU-West WireGuard relay clusters experience packet fragmentation when interface MTU exceeds 1420 bytes. Lowering tunnel MTU to 1380 across eng-vpn-relay clusters and verifying gateway pool maxPoolSize=40 resolves the TLS handshake timeouts.',
        status: 'verified',
        groundednessScore: 97.4,
        selectedAgents: ['master_agent', 'it_agent', 'verifier_agent'],
        citations: [
          {
            sourceName: 'network-runbook-2026.pdf',
            chunkId: 'demo-it-01',
            department: 'it',
            pageOrRow: 'p. 12',
            excerpt:
              'WireGuard relay nodes experience TLS handshake timeouts when interface MTU exceeds 1420 bytes. Set MTU to 1380.',
            relevanceScore: 0.98,
          },
        ],
        toolResults: { simulated: true },
        memoryHits: [],
        proposedAction: {
          actionType: 'create_ticket',
          title: 'Apply WireGuard MTU 1380 policy & open Jira INFRA-412',
          requestedByAgent: 'it_agent',
          groundednessScore: 97.4,
        },
        provider: 'demo_simulator',
        model: 'simulated-enterprise-v1',
        trace: [
          { agentId: 'master_agent', stage: 'plan', summary: 'Routed incident query to IT Support Agent', durationMs: 36, status: 'completed' },
          { agentId: 'it_agent', stage: 'retrieve', summary: 'Retrieved 3 chunks from network-runbook-2026.pdf', durationMs: 95, status: 'completed' },
          { agentId: 'verifier_agent', stage: 'verify', summary: 'Verified 97.4% groundedness against runbook', durationMs: 42, status: 'completed' },
        ],
      },
      createdAt: now,
    },
  ];

  return { user, company, tasks, approvals, workflows, documents, threads };
}

function getState(): SandboxState {
  const raw = sessionStorage.getItem(SANDBOX_STATE_KEY);
  if (raw) {
    try {
      return JSON.parse(raw) as SandboxState;
    } catch {
      // reset corrupted state
    }
  }
  const init = createInitialSandboxState();
  sessionStorage.setItem(SANDBOX_STATE_KEY, JSON.stringify(init));
  return init;
}

function saveState(state: SandboxState): void {
  sessionStorage.setItem(SANDBOX_STATE_KEY, JSON.stringify(state));
}

export function startOfflineDemoSandbox(): AuthSessionResponseDTO {
  sessionStorage.setItem(SANDBOX_FLAG_KEY, 'true');
  const state = getState();
  return {
    user: state.user,
    company: state.company,
    tokens: {
      accessToken: 'offline-demo-sandbox-token',
      refreshToken: 'offline-demo-sandbox-refresh',
      expiresIn: '15m',
    },
  };
}

export const offlineDemoApi = {
  getMe: () => {
    const s = getState();
    return { user: s.user, company: s.company };
  },
  getOverview: (): DashboardOverviewDTO => {
    const s = getState();
    return {
      company: s.company,
      metrics: {
        activeAgents: s.company.enabledAgents.length,
        totalTasks: s.tasks.length,
        openTasks: s.tasks.filter((t) => !['completed', 'rejected'].includes(t.status)).length,
        pendingApprovals: s.approvals.filter((a) => a.status === 'pending').length,
        indexedDocuments: s.documents.length,
        avgGroundednessScore: 97.5,
        auditEventsLast24h: 6,
      },
      recentTasks: s.tasks.slice(0, 6),
      pendingApprovals: s.approvals.filter((a) => a.status === 'pending'),
      recentAuditLogs: [
        {
          id: 'demo-log-1',
          companyId: s.company.id,
          actorRole: 'demo_visitor',
          action: 'demo.session_started',
          resourceType: 'auth',
          status: 'success',
          createdAt: s.company.createdAt,
        },
      ],
    };
  },
  getAgentStatus: () => {
    const s = getState();
    return {
      enabledAgents: s.company.enabledAgents,
      accuracyThreshold: s.company.accuracyThreshold,
      aiEngine: { reachable: false, details: { mode: 'offline_demo_simulator' } },
      registry: null,
    };
  },
  listTasks: () => getState().tasks,
  createTask: (body: {
    title: string;
    description: string;
    department: Department;
    priority: TaskPriority;
    assignedAgent?: string;
    requiresApproval: boolean;
  }) => {
    const s = getState();
    const now = new Date().toISOString();
    const task: TaskDTO = {
      id: `demo-t-${Date.now()}`,
      companyId: s.company.id,
      title: body.title,
      description: body.description,
      department: body.department,
      priority: body.priority,
      status: body.requiresApproval ? 'pending_approval' : 'pending',
      assignedAgent: (body.assignedAgent as TaskDTO['assignedAgent']) ?? 'master_agent',
      createdByUserId: s.user.id,
      requiresApproval: body.requiresApproval,
      citations: [],
      createdAt: now,
      updatedAt: now,
    };
    s.tasks.unshift(task);
    saveState(s);
    return { task, approval: null };
  },
  updateTask: (id: string, body: { status?: TaskDTO['status']; priority?: TaskPriority }) => {
    const s = getState();
    const task = s.tasks.find((t) => t.id === id);
    if (!task) throw new Error('Task not found');
    if (body.status) task.status = body.status;
    if (body.priority) task.priority = body.priority;
    task.updatedAt = new Date().toISOString();
    saveState(s);
    return task;
  },
  listApprovals: () => getState().approvals,
  listDocuments: () => getState().documents,
  listWorkflows: () => getState().workflows,
  listWorkspaceThreads: () => getState().threads,
  solveWorkspaceQuery: (body: { query: string; department?: Department }): SolveQueryResponseDTO => {
    const s = getState();
    const dept = body.department ?? 'it';
    const result: SolveQueryResponseDTO = {
      answer:
        `[Simulated Demo Response — Offline Sandbox]\n\n` +
        `Master AI Agent routed "${body.query}" to ${dept.toUpperCase()} specialists and verified against the demo knowledge base.`,
      status: 'verified',
      groundednessScore: 95.4,
      selectedAgents: ['master_agent', 'it_agent', 'verifier_agent'],
      citations: [
        {
          sourceName: 'network-runbook-2026.pdf',
          chunkId: 'demo-sim-01',
          department: dept,
          pageOrRow: 'Section 2',
          excerpt: 'Simulated demo citation preview from isolated sample pack.',
          relevanceScore: 0.95,
        },
      ],
      toolResults: { simulated: true },
      memoryHits: [],
      proposedAction: null,
      provider: 'demo_simulator',
      model: 'simulated-enterprise-v1',
      trace: [
        { agentId: 'master_agent', stage: 'plan', summary: 'Routed demo query', durationMs: 25, status: 'completed' },
        { agentId: 'verifier_agent', stage: 'verify', summary: 'Simulated 95.4% groundedness', durationMs: 32, status: 'completed' },
      ],
    };
    s.threads.unshift({
      id: `demo-th-${Date.now()}`,
      companyId: s.company.id,
      userId: s.user.id,
      query: body.query,
      department: dept,
      result,
      createdAt: new Date().toISOString(),
    });
    saveState(s);
    return result;
  },
  classifyProblem: (text: string): ClassifyProblemDTO => {
    const lower = text.toLowerCase();
    const dept = lower.includes('leave') ? 'hr' : lower.includes('sales') ? 'data' : 'it';
    return {
      predictedDepartment: dept,
      confidencePct: 94.2,
      candidates: [{ department: dept, confidencePct: 94.2 }],
      modelValidationAccuracyPct: 96.0,
    };
  },
  getAnomalies: (metricName?: string): AnomalyReportDTO => ({
    source: 'q3-sales-revenue.csv (Simulated Demo)',
    metric: metricName ?? 'revenue',
    summary: { count: 9, mean: 150644, stdDev: 14820, anomalyCount: 1 },
    series: [
      { label: 'Jan', value: 142000, zScore: -0.58, isAnomaly: false },
      { label: 'Feb', value: 148500, zScore: -0.14, isAnomaly: false },
      { label: 'Mar', value: 151200, zScore: 0.04, isAnomaly: false },
      { label: 'Apr', value: 155800, zScore: 0.35, isAnomaly: false },
      { label: 'May', value: 154000, zScore: 0.23, isAnomaly: false },
      { label: 'Jun', value: 118400, zScore: -2.18, isAnomaly: true },
      { label: 'Jul', value: 158100, zScore: 0.5, isAnomaly: false },
      { label: 'Aug', value: 163400, zScore: 0.86, isAnomaly: false },
      { label: 'Sep', value: 168500, zScore: 1.2, isAnomaly: false },
    ],
    anomalies: [{ label: 'Jun', value: 118400, zScore: -2.18, isAnomaly: true }],
    forecast: [
      { label: 'Oct', predictedValue: 171200 },
      { label: 'Nov', predictedValue: 174900 },
      { label: 'Dec', predictedValue: 178400 },
    ],
  }),
};
