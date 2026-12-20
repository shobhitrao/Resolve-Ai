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
