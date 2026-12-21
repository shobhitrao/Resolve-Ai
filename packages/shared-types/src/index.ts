export type UserRole = 'super_admin' | 'company_admin' | 'manager' | 'employee' | 'demo_visitor';

export type Department =
  | 'it'
  | 'hr'
  | 'data'
  | 'finance'
  | 'sales'
  | 'support'
  | 'engineering'
  | 'operations'
  | 'general';

export type AgentId =
  | 'master_agent'
  | 'it_agent'
  | 'hr_agent'
  | 'data_agent'
  | 'verifier_agent'
  | 'finance_agent'
  | 'sales_agent'
  | 'support_agent'
  | 'coding_agent'
  | 'research_agent'
  | 'operations_agent';

export type TaskPriority = 'low' | 'medium' | 'high' | 'critical';

export type TaskStatus =
  | 'pending'
  | 'in_progress'
  | 'pending_approval'
  | 'approved'
  | 'completed'
  | 'rejected';

export type ApprovalStatus = 'pending' | 'approved' | 'rejected';

export type DocumentStatus = 'queued' | 'indexing' | 'indexed' | 'failed';

export interface CompanyDTO {
  id: string;
  name: string;
  slug: string;
  industry: string;
  plan: 'starter' | 'enterprise';
  enabledAgents: AgentId[];
  accuracyThreshold: number;
  isDemo?: boolean;
  createdAt: string;
}

export interface AuthUserDTO {
  id: string;
  companyId: string;
  name: string;
  email: string;
  role: UserRole;
  department: Department;
  isActive: boolean;
  isDemo?: boolean;
  createdAt: string;
}

export interface AuthTokensDTO {
  accessToken: string;
  refreshToken: string;
  expiresIn: string;
}

export interface AuthSessionResponseDTO {
  user: AuthUserDTO;
  company: CompanyDTO;
  tokens: AuthTokensDTO;
}

export interface CitationDTO {
  sourceName: string;
  chunkId: string;
  department: Department;
  pageOrRow?: string;
  excerpt: string;
  relevanceScore: number;
}

export interface AgentTraceStep {
  id?: string;
  agentId: AgentId;
  stage: 'understand' | 'plan' | 'retrieve' | 'execute_tool' | 'verify' | 'respond';
  summary: string;
  durationMs: number;
  status: 'running' | 'completed' | 'failed';
  timestamp?: string;
}

export interface SolveQueryRequestDTO {
  query: string;
  department?: Department;
  createActionIfProposed?: boolean;
}

export interface SolveQueryResponseDTO {
  answer: string;
  status: 'verified' | 'insufficient_evidence' | 'low_confidence';
  groundednessScore: number;
  selectedAgents: AgentId[];
  citations: CitationDTO[];
  toolResults: Record<string, unknown>;
  memoryHits: Array<{
    previousQuery: string;
    resolution: string;
    groundednessScore: number;
    similarity: number;
  }>;
  proposedAction: {
    actionType: ApprovalDTO['actionType'];
    title: string;
    requestedByAgent: AgentId;
    groundednessScore: number;
  } | null;
  provider: string;
  model: string;
  trace: AgentTraceStep[];
  createdTask?: TaskDTO | null;
  createdApproval?: ApprovalDTO | null;
  cached?: boolean;
}

export interface ClassifyProblemDTO {
  predictedDepartment: string;
  confidencePct: number;
  candidates: Array<{ department: string; confidencePct: number }>;
  modelValidationAccuracyPct: number;
}

export interface AnomalyReportDTO {
  source: string;
  metric: string;
  summary: {
    count: number;
    mean: number;
    stdDev: number;
    anomalyCount: number;
  };
  series: Array<{
    label: string;
    value: number;
    zScore: number;
    isAnomaly: boolean;
  }>;
  anomalies: Array<{
    label: string;
    value: number;
    zScore: number;
    isAnomaly: boolean;
  }>;
  forecast: Array<{
    label: string;
    predictedValue: number;
  }>;
}

export interface WorkspaceThreadEntryDTO {
  id: string;
  companyId: string;
  userId: string;
  query: string;
  department: Department;
  result: SolveQueryResponseDTO;
  createdAt: string;
}

export interface WorkflowDTO {
  id: string;
  companyId: string;
  name: string;
  triggerType: 'manual' | 'schedule' | 'anomaly_alert' | 'ticket_created';
  department: Department;
  promptTemplate: string;
  requiresApproval: boolean;
  webhookUrl?: string;
  isActive: boolean;
  runCount: number;
  lastRunAt?: string;
  lastGroundednessScore?: number;
  createdByUserId: string;
  createdAt: string;
}

export interface TaskDTO {
  id: string;
  companyId: string;
  title: string;
  description: string;
  department: Department;
  priority: TaskPriority;
  status: TaskStatus;
  assignedAgent?: AgentId;
  assigneeUserId?: string;
  createdByUserId: string;
  requiresApproval: boolean;
  groundednessScore?: number;
  citations: CitationDTO[];
  createdAt: string;
  updatedAt: string;
}

export interface ApprovalDTO {
  id: string;
  companyId: string;
  taskId?: string;
  actionType: 'assign_task' | 'send_email' | 'create_ticket' | 'trigger_workflow' | 'execute_script';
  title: string;
  payloadPreview: Record<string, unknown>;
  requestedByAgent: AgentId;
  requestedByUserId: string;
  status: ApprovalStatus;
  reviewedByUserId?: string;
  reviewNote?: string;
  groundednessScore: number;
  createdAt: string;
  reviewedAt?: string;
}

export interface DocumentMetaDTO {
  id: string;
  companyId: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  department: Department;
  status: DocumentStatus;
  chunkCount: number;
  uploadedByUserId: string;
  createdAt: string;
}

export interface AuditLogDTO {
  id: string;
  companyId: string;
  actorUserId?: string;
  actorRole?: UserRole | 'system';
  action: string;
  resourceType: 'auth' | 'company' | 'user' | 'task' | 'approval' | 'document' | 'agent' | 'workflow';
  resourceId?: string;
  status: 'success' | 'denied' | 'error';
  ipAddress?: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

export interface DashboardOverviewDTO {
  company: CompanyDTO;
  metrics: {
    activeAgents: number;
    totalTasks: number;
    openTasks: number;
    pendingApprovals: number;
    indexedDocuments: number;
    avgGroundednessScore: number;
    auditEventsLast24h: number;
  };
  recentTasks: TaskDTO[];
  pendingApprovals: ApprovalDTO[];
  recentAuditLogs: AuditLogDTO[];
}

export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
  requestId?: string;
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
  requestId?: string;
}
