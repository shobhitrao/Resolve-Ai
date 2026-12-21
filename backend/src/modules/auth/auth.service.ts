import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import type {
  AuthSessionResponseDTO,
  AuthTokensDTO,
  AuthUserDTO,
  Department,
  UserRole,
} from '@resolveai/shared-types';
import { env } from '../../config/env.js';
import { getStore, type StoredUserRecord } from '../../db/store.js';
import { conflict, forbidden, unauthorized } from '../../utils/errors.js';
import { recordAudit } from '../audit/audit.service.js';

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function toPublicUser(user: StoredUserRecord): AuthUserDTO {
  return {
    id: user.id,
    companyId: user.companyId,
    name: user.name,
    email: user.email,
    role: user.role,
    department: user.department as Department,
    isActive: user.isActive,
    isDemo: user.role === 'demo_visitor',
    createdAt: user.createdAt,
  };
}

function slugify(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return base || 'workspace';
}

const BCRYPT_ROUNDS = env.NODE_ENV === 'test' ? 10 : 12;

async function issueTokens(user: StoredUserRecord): Promise<AuthTokensDTO> {
  const accessToken = jwt.sign(
    {
      sub: user.id,
      companyId: user.companyId,
      role: user.role,
      email: user.email,
    },
    env.JWT_ACCESS_SECRET,
    {
      algorithm: 'HS256',
      expiresIn: env.JWT_ACCESS_EXPIRES_IN as jwt.SignOptions['expiresIn'],
    },
  );

  const refreshToken = jwt.sign(
    {
      sub: user.id,
      companyId: user.companyId,
      jti: crypto.randomUUID(),
    },
    env.JWT_REFRESH_SECRET,
    {
      algorithm: 'HS256',
      expiresIn: env.JWT_REFRESH_EXPIRES_IN as jwt.SignOptions['expiresIn'],
    },
  );

  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  await getStore().createRefreshSession({
    userId: user.id,
    companyId: user.companyId,
    tokenHash: hashToken(refreshToken),
    expiresAt,
    revoked: false,
  });

  return {
    accessToken,
    refreshToken,
    expiresIn: env.JWT_ACCESS_EXPIRES_IN,
  };
}

export async function registerWorkspace(input: {
  companyName: string;
  industry?: string;
  adminName: string;
  email: string;
  password: string;
  ipAddress?: string;
}): Promise<AuthSessionResponseDTO> {
  const store = getStore();
  const existingEmail = await store.findUserByEmail(input.email);
  if (existingEmail) {
    throw conflict('An account with this email already exists');
  }

  let slug = slugify(input.companyName);
  const existingSlug = await store.findCompanyBySlug(slug);
  if (existingSlug) {
    slug = `${slug}-${crypto.randomBytes(2).toString('hex')}`;
  }

  const company = await store.createCompany({
    name: input.companyName,
    slug,
    industry: input.industry ?? 'Technology',
    plan: 'enterprise',
    enabledAgents: ['master_agent', 'it_agent', 'hr_agent', 'data_agent', 'verifier_agent'],
    accuracyThreshold: 90,
  });

  const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
  const user = await store.createUser({
    companyId: company.id,
    name: input.adminName,
    email: input.email,
    passwordHash,
    role: 'company_admin',
    department: 'general',
    isActive: true,
  });

  // Seed initial realistic starter tasks and an approval item for the new workspace
  const starterTask = await store.createTask({
    companyId: company.id,
    title: 'Audit Q4 VPN latency spikes in engineering subnet',
    description:
      'IT Agent flagged repeated TLS handshake timeouts during peak build hours across remote nodes.',
    department: 'it',
    priority: 'high',
    status: 'pending_approval',
    assignedAgent: 'it_agent',
    createdByUserId: user.id,
    requiresApproval: true,
    groundednessScore: 96,
    citations: [
      {
        sourceName: 'network-runbook-2026.pdf',
        chunkId: 'chunk-it-04',
        department: 'it',
        pageOrRow: 'p. 12',
        excerpt: 'MTU mismatches above 1420 bytes trigger packet fragmentation on WireGuard relays.',
        relevanceScore: 0.96,
      },
    ],
  });

  await store.createApproval({
    companyId: company.id,
    taskId: starterTask.id,
    actionType: 'create_ticket',
    title: 'Apply WireGuard MTU 1380 policy & open Jira infrastructure ticket',
    payloadPreview: {
      targetCluster: 'eng-vpn-relay-02',
      proposedMtu: 1380,
      jiraProject: 'INFRA',
    },
    requestedByAgent: 'it_agent',
    requestedByUserId: user.id,
    status: 'pending',
    groundednessScore: 96,
  });

  await store.createWorkflow({
    companyId: company.id,
    name: 'VPN Latency & MTU Audit',
    triggerType: 'schedule',
    department: 'it',
    promptTemplate: 'Diagnose WireGuard VPN TLS handshake timeouts and verify MTU remediation policy.',
    requiresApproval: true,
    isActive: true,
    createdByUserId: user.id,
  });

  await store.createWorkflow({
    companyId: company.id,
    name: 'Weekly Revenue Anomaly Digest',
    triggerType: 'anomaly_alert',
    department: 'data',
    promptTemplate: 'Analyze Q3 revenue trends from uploaded CSV datasets and report anomalies.',
    requiresApproval: true,
    isActive: true,
    createdByUserId: user.id,
  });

  await recordAudit({
    companyId: company.id,
    actorUserId: user.id,
    actorRole: user.role,
    action: 'workspace.registered',
    resourceType: 'company',
    resourceId: company.id,
    ipAddress: input.ipAddress,
    metadata: { companyName: company.name },
  });

  const tokens = await issueTokens(user);
  return { user: toPublicUser(user), company, tokens };
}

export async function loginUser(input: {
  email: string;
  password: string;
  ipAddress?: string;
}): Promise<AuthSessionResponseDTO> {
  const store = getStore();
  const user = await store.findUserByEmail(input.email);
  if (!user) {
    throw unauthorized('Invalid email or password');
  }
  if (!user.isActive) {
    throw forbidden('User account is deactivated');
  }

  const valid = await bcrypt.compare(input.password, user.passwordHash);
  if (!valid) {
    await recordAudit({
      companyId: user.companyId,
      actorUserId: user.id,
      actorRole: user.role,
      action: 'auth.login_failed',
      resourceType: 'auth',
      status: 'denied',
      ipAddress: input.ipAddress,
    });
    throw unauthorized('Invalid email or password');
  }

  const company = await store.findCompanyById(user.companyId);
  if (!company) {
    throw unauthorized('Workspace not found');
  }

  await recordAudit({
    companyId: company.id,
    actorUserId: user.id,
    actorRole: user.role,
    action: 'auth.login',
    resourceType: 'auth',
    ipAddress: input.ipAddress,
  });

  const tokens = await issueTokens(user);
  return { user: toPublicUser(user), company, tokens };
}

export async function refreshAuthSession(refreshToken: string): Promise<AuthTokensDTO> {
  const store = getStore();
  let decoded: { sub: string; companyId: string };
  try {
    decoded = jwt.verify(refreshToken, env.JWT_REFRESH_SECRET, {
      algorithms: ['HS256'],
    }) as {
      sub: string;
      companyId: string;
    };
  } catch {
    throw unauthorized('Invalid or expired refresh token');
  }

  const tokenHash = hashToken(refreshToken);
  const session = await store.findRefreshSession(tokenHash);
  if (!session || session.revoked || new Date(session.expiresAt).getTime() < Date.now()) {
    throw unauthorized('Refresh session revoked or expired');
  }

  await store.revokeRefreshSession(session.id);

  const user = await store.findUserById(decoded.sub, decoded.companyId);
  if (!user || !user.isActive) {
    throw unauthorized('User account unavailable');
  }

  return issueTokens(user);
}

export async function logoutSession(refreshToken: string, ipAddress?: string): Promise<void> {
  const store = getStore();
  const session = await store.findRefreshSession(hashToken(refreshToken));
  if (!session || session.revoked) return;
  await store.revokeRefreshSession(session.id);
  await recordAudit({
    companyId: session.companyId,
    actorUserId: session.userId,
    action: 'auth.logout',
    resourceType: 'auth',
    ipAddress,
  });
}

export async function createWorkspaceUser(input: {
  companyId: string;
  actorUserId: string;
  actorRole: UserRole;
  name: string;
  email: string;
  password: string;
  role: UserRole;
  department: Department;
  ipAddress?: string;
}): Promise<AuthUserDTO> {
  const store = getStore();
  const existing = await store.findUserByEmail(input.email);
  if (existing) {
    throw conflict('An account with this email already exists');
  }

  const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
  const created = await store.createUser({
    companyId: input.companyId,
    name: input.name,
    email: input.email,
    passwordHash,
    role: input.role,
    department: input.department,
    isActive: true,
  });

  await recordAudit({
    companyId: input.companyId,
    actorUserId: input.actorUserId,
    actorRole: input.actorRole,
    action: 'user.created',
    resourceType: 'user',
    resourceId: created.id,
    ipAddress: input.ipAddress,
    metadata: { assignedRole: input.role, department: input.department },
  });

  return toPublicUser(created);
}

/**
 * Provision an isolated, ephemeral sandbox tenant and restricted `demo_visitor`
 * session for recruiters and portfolio visitors with zero shared passwords.
 */
export async function startDemoSession(ipAddress?: string): Promise<AuthSessionResponseDTO> {
  const store = getStore();
  const suffix = crypto.randomBytes(4).toString('hex');

  const company = await store.createCompany({
    name: 'ResolveAI Demo Corp',
    slug: `demo-${suffix}`,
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
  });

  const randomSecret = crypto.randomBytes(32).toString('hex');
  const passwordHash = await bcrypt.hash(randomSecret, BCRYPT_ROUNDS);
  const user = await store.createUser({
    companyId: company.id,
    name: 'Demo Visitor',
    email: `visitor-${suffix}@demo.resolveai.local`,
    passwordHash,
    role: 'demo_visitor',
    department: 'general',
    isActive: true,
  });

  // Seed realistic synthetic enterprise data isolated to this demo tenant
  const taskIt = await store.createTask({
    companyId: company.id,
    title: 'Mitigate EU-West WireGuard VPN handshake timeouts',
    description:
      'Lower WireGuard interface MTU to 1380 on eng-vpn-relay-02 and verify HTTP 504 gateway pool maxPoolSize=40.',
    department: 'it',
    priority: 'high',
    status: 'pending_approval',
    assignedAgent: 'it_agent',
    createdByUserId: user.id,
    requiresApproval: true,
    groundednessScore: 97.4,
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
  });

  const taskFinance = await store.createTask({
    companyId: company.id,
    title: 'Reallocate Q4 cloud GPU inference budget variance',
    description:
      'Reallocate $14,200 from idle staging capacity to production inference cluster to keep Q4 variance under 1.8%.',
    department: 'finance',
    priority: 'medium',
    status: 'pending_approval',
    assignedAgent: 'finance_agent',
    createdByUserId: user.id,
    requiresApproval: true,
    groundednessScore: 95.6,
    citations: [
      {
        sourceName: 'fy26-cloud-budget-controls.pdf',
        chunkId: 'demo-fin-01',
        department: 'finance',
        pageOrRow: 'p. 9',
        excerpt:
          'Departmental GPU variance under 2.0% may be rebalanced across staging and production pools with manager sign-off.',
        relevanceScore: 0.94,
      },
    ],
  });

  await store.createTask({
    companyId: company.id,
    title: 'Diagnose June Q3 conversion dip in sales dataset',
    description:
      'Isolation Forest flagged June (revenue $118,400, z-score -2.41); XGBoost forecasts recovery above $168k.',
    department: 'data',
    priority: 'high',
    status: 'completed',
    assignedAgent: 'data_agent',
    createdByUserId: user.id,
    requiresApproval: false,
    groundednessScore: 98.1,
    citations: [
      {
        sourceName: 'q3-sales-revenue.csv',
        chunkId: 'demo-data-01',
        department: 'data',
        pageOrRow: 'rows 6-9',
        excerpt: 'Jun,118400,16.1,78 | Jul,158100,22.3,40 | Aug,163400,22.8,36 | Sep,168500,23.1,34',
        relevanceScore: 0.97,
      },
    ],
  });

  await store.createTask({
    companyId: company.id,
    title: 'Verify Q1 annual leave carryover policy for engineering',
    description:
      'Confirmed full-time employees receive 24 annual paid leave days and may carry over up to 8 unused days into Q1.',
    department: 'hr',
    priority: 'low',
    status: 'approved',
    assignedAgent: 'hr_agent',
    createdByUserId: user.id,
    requiresApproval: false,
    groundednessScore: 99.0,
    citations: [],
  });

  await store.createTask({
    companyId: company.id,
    title: 'Prepare SOC2 security questionnaire draft for Acme Renewal',
    description:
      'Sales Agent compiled tenant isolation, HMAC signing, and RBAC evidence for enterprise procurement review.',
    department: 'sales',
    priority: 'medium',
    status: 'in_progress',
    assignedAgent: 'sales_agent',
    createdByUserId: user.id,
    requiresApproval: false,
    groundednessScore: 94.8,
    citations: [],
  });

  await store.createApproval({
    companyId: company.id,
    taskId: taskIt.id,
    actionType: 'create_ticket',
    title: 'Apply WireGuard MTU 1380 policy & open Jira INFRA-412',
    payloadPreview: {
      targetCluster: 'eng-vpn-relay-02',
      proposedMtu: 1380,
      jiraProject: 'INFRA',
    },
    requestedByAgent: 'it_agent',
    requestedByUserId: user.id,
    status: 'pending',
    groundednessScore: 97.4,
  });

  await store.createApproval({
    companyId: company.id,
    taskId: taskFinance.id,
    actionType: 'trigger_workflow',
    title: 'Approve Q4 GPU capacity reallocation ($14,200)',
    payloadPreview: {
      sourcePool: 'staging-batch-gpu',
      targetPool: 'prod-inference-us-east',
      amountUsd: 14200,
    },
    requestedByAgent: 'finance_agent',
    requestedByUserId: user.id,
    status: 'pending',
    groundednessScore: 95.6,
  });

  const wf1 = await store.createWorkflow({
    companyId: company.id,
    name: 'VPN Latency & MTU Audit',
    triggerType: 'schedule',
    department: 'it',
    promptTemplate: 'Diagnose WireGuard VPN TLS handshake timeouts and verify MTU remediation policy.',
    requiresApproval: true,
    isActive: true,
    createdByUserId: user.id,
  });
  await store.updateWorkflow(wf1.id, company.id, {
    runCount: 7,
    lastRunAt: new Date(Date.now() - 3600 * 1000).toISOString(),
    lastGroundednessScore: 97.4,
  });

  const wf2 = await store.createWorkflow({
    companyId: company.id,
    name: 'Weekly Revenue Anomaly Digest',
    triggerType: 'anomaly_alert',
    department: 'data',
    promptTemplate: 'Analyze Q3 revenue trends from uploaded CSV datasets and report anomalies.',
    requiresApproval: true,
    isActive: true,
    createdByUserId: user.id,
  });
  await store.updateWorkflow(wf2.id, company.id, {
    runCount: 4,
    lastRunAt: new Date(Date.now() - 7200 * 1000).toISOString(),
    lastGroundednessScore: 98.1,
  });

  const wf3 = await store.createWorkflow({
    companyId: company.id,
    name: 'Q4 Budget Variance Alert',
    triggerType: 'manual',
    department: 'finance',
    promptTemplate: 'Verify cloud GPU commitment variance against departmental budgets.',
    requiresApproval: true,
    isActive: true,
    createdByUserId: user.id,
  });
  await store.updateWorkflow(wf3.id, company.id, {
    runCount: 2,
    lastRunAt: new Date(Date.now() - 86400 * 1000).toISOString(),
    lastGroundednessScore: 95.6,
  });

  const sampleDocs = [
    { filename: 'network-runbook-2026.pdf', mimeType: 'application/pdf', sizeBytes: 248320, dept: 'it' as const, chunks: 18 },
    { filename: 'hr-leave-policy-2027.txt', mimeType: 'text/plain', sizeBytes: 18432, dept: 'hr' as const, chunks: 6 },
    { filename: 'q3-sales-revenue.csv', mimeType: 'text/csv', sizeBytes: 42100, dept: 'data' as const, chunks: 12 },
    { filename: 'fy26-cloud-budget-controls.pdf', mimeType: 'application/pdf', sizeBytes: 194560, dept: 'finance' as const, chunks: 14 },
  ];
  for (const d of sampleDocs) {
    const createdDoc = await store.createDocumentMeta({
      companyId: company.id,
      filename: d.filename,
      mimeType: d.mimeType,
      sizeBytes: d.sizeBytes,
      department: d.dept,
      status: 'indexed',
      chunkCount: d.chunks,
      uploadedByUserId: user.id,
    });
    await store.updateDocumentStatus(createdDoc.id, company.id, { status: 'indexed', chunkCount: d.chunks });
  }

  await store.createThreadEntry({
    companyId: company.id,
    userId: user.id,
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
      toolResults: { matchedSignals: ['wireguard', 'tls', 'mtu', 'timeout'] },
      memoryHits: [],
      proposedAction: {
        actionType: 'create_ticket',
        title: 'Apply WireGuard MTU 1380 policy & open Jira INFRA-412',
        requestedByAgent: 'it_agent',
        groundednessScore: 97.4,
      },
      provider: 'demo_seed',
      model: 'resolveai-verified-v1',
      trace: [
        { agentId: 'master_agent', stage: 'plan', summary: 'Routed incident query to IT Support Agent', durationMs: 38, status: 'completed' },
        { agentId: 'it_agent', stage: 'retrieve', summary: 'Retrieved 3 chunks from network-runbook-2026.pdf', durationMs: 112, status: 'completed' },
        { agentId: 'verifier_agent', stage: 'verify', summary: 'Verified 97.4% groundedness against runbook', durationMs: 54, status: 'completed' },
      ],
    },
  });

  await recordAudit({
    companyId: company.id,
    actorUserId: user.id,
    actorRole: user.role,
    action: 'demo.session_started',
    resourceType: 'auth',
    ipAddress: ipAddress,
    metadata: { sandbox: true },
  });

  const tokens = await issueTokens(user);
  return {
    user: toPublicUser(user),
    company: { ...company, isDemo: true },
    tokens,
  };
}
